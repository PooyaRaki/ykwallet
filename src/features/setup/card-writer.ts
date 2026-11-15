import { createKdfDo } from '#src/protocol/openpgp/kdf.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import type { KdfParameters } from '#src/protocol/openpgp/card.types.ts';
import { DATA_OBJECT_TAG } from '#src/protocol/openpgp/card.constants.ts';
import { computeFingerprint, encodeCreationTime } from '#src/protocol/openpgp/fingerprint.ts';
import { DEFAULT_ADMIN_PIN, SECP256K1_ATTRIBUTES } from '#src/protocol/openpgp/openpgp.constants.ts';
import {
  putData,
  resetUserPin,
  changeAdminPin,
  verifyAdminPin,
  importSignatureKey,
  generateSignatureKey,
} from '#src/protocol/openpgp/openpgp-admin-commands.ts';
import type {
  PinStep,
  KeyOrigin,
  PinStates,
  SetupPlan,
  WriteStep,
  WriteHooks,
  WriteOutcome,
  KeySettingWrite,
  KeySettingStepName,
} from '#src/features/setup/setup.types.ts';
import {
  WRITE_STEP,
  PIN_STATE_TEXT,
  PIN_ONCE_STATUS,
  TOUCH_FIXED_UIF,
  PINS_FACTORY_NOTE,
  PINS_UNCHANGED_NOTE,
  KEY_ABANDONED_MESSAGE,
} from '#src/features/setup/setup.constants.ts';

/**
 * Gives the admin PIN on the card once the KDF step (if any) is done: writing the KDF-DO resets it to the factory
 * default, so with the KDF chosen it is `12345678` (to be hashed with the new KDF).
 *
 * @param {SetupPlan} plan - The setup plan.
 *
 * @returns {Buffer} A new buffer with the PIN; the caller must zero it.
 */
function currentAdminPin(plan: SetupPlan): Buffer {
  return plan.settings.enableKdf ? Buffer.from(DEFAULT_ADMIN_PIN, 'utf8') : Buffer.from(plan.pins.adminPin);
}

/**
 * Says what the PINs on the card are, for an error that stops setup before the key step.
 *
 * @param {PinStates} pins - What each PIN is now.
 *
 * @returns {string} One sentence that also says no key was written. It names a factory PIN (a public default), never
 * a PIN typed in this run.
 */
function describePins(pins: PinStates): string {
  if (pins.user === 'unchanged' && pins.admin === 'unchanged') {
    return PINS_UNCHANGED_NOTE;
  }
  if (pins.user === 'factory' && pins.admin === 'factory') {
    return PINS_FACTORY_NOTE;
  }
  return `The user PIN is ${PIN_STATE_TEXT.user[pins.user]} and the admin PIN is ${PIN_STATE_TEXT.admin[pins.admin]}; no key was written.`;
}

/**
 * Builds the runner of the steps before the key step. It tracks what each PIN is, so a failure can say so.
 *
 * @param {WriteHooks['progress']} progress - Shows the progress line of each step.
 *
 * @returns {PinStep} Runs one step; on failure it throws an error naming the step and what the PINs are now.
 */
function pinStepRunner(progress: WriteHooks['progress']): PinStep {
  let pins: PinStates = { user: 'unchanged', admin: 'unchanged' };
  return async (step: WriteStep, work: () => Promise<void>, changes: Partial<PinStates> = {}) => {
    progress(step.progress);
    try {
      await work();
    } catch (error) {
      throw new Error(`Setup stopped at the ${step.name}: ${errorMessage(error)}. ${describePins(pins)}`, {
        cause: error,
      });
    }
    pins = { ...pins, ...changes };
  };
}

/**
 * Turns the KDF on with fresh salts, then verifies the factory admin PIN the card now has, hashed with the new KDF.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 * @param {PinStep} step - Runs one step.
 *
 * @returns {Promise<KdfParameters>} The new KDF parameters.
 * @throws {Error} If the write or the verification fails.
 */
async function turnOnKdf(transmit: Transmit, plan: SetupPlan, step: PinStep): Promise<KdfParameters> {
  const { kdf, encoded } = createKdfDo(plan.random);
  await step(WRITE_STEP.kdf, () => putData(transmit, DATA_OBJECT_TAG.KDF, encoded, WRITE_STEP.kdf.name), {
    user: 'factory',
    admin: 'factory',
  });
  const adminPin = currentAdminPin(plan);
  try {
    await step(WRITE_STEP.verifyAdminPin, () => verifyAdminPin(transmit, adminPin, kdf));
  } finally {
    adminPin.fill(0);
  }
  return kdf;
}

/**
 * Verifies the admin PIN, turns the KDF on if chosen, and sets the new PINs, leaving PW3 verified.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 * @param {PinStep} step - Runs one step.
 *
 * @throws {Error} At the first failure, naming the step and what the PINs are now.
 */
async function preparePins(transmit: Transmit, plan: SetupPlan, step: PinStep): Promise<void> {
  const { adminPin, newAdminPin, newUserPin } = plan.pins;
  await step(WRITE_STEP.verifyAdminPin, () => verifyAdminPin(transmit, adminPin, plan.kdf));
  const kdf = plan.settings.enableKdf ? await turnOnKdf(transmit, plan, step) : plan.kdf;
  if (newUserPin !== undefined) {
    await step(WRITE_STEP.userPin, () => resetUserPin(transmit, newUserPin, kdf), { user: 'new' });
  }
  if (newAdminPin !== undefined) {
    const oldPin = currentAdminPin(plan);
    try {
      await step(WRITE_STEP.adminPin, () => changeAdminPin(transmit, oldPin, newAdminPin, kdf), { admin: 'new' });
    } finally {
      oldPin.fill(0);
    }
    await step(WRITE_STEP.verifyNewAdminPin, () => verifyAdminPin(transmit, newAdminPin, kdf));
  }
}

/**
 * Asks whether to retry the failed key step. A cancelled or failed question counts as giving up.
 *
 * @param {WriteHooks['askRetry']} askRetry - Asks the user.
 * @param {KeyOrigin} origin - Where the key is made; picks the message on giving up.
 *
 * @returns {Promise<boolean>} `true` to try the key step again.
 * @throws {Error} `KEY_ABANDONED_MESSAGE[origin]`, with the question's error as `cause`, if the question fails
 * (Ctrl+C, closed terminal).
 */
async function retryWanted(askRetry: WriteHooks['askRetry'], origin: KeyOrigin): Promise<boolean> {
  try {
    return await askRetry();
  } catch (cause) {
    throw new Error(KEY_ABANDONED_MESSAGE[origin], { cause });
  }
}

/**
 * Writes the key attributes, then imports the derived key or has the card generate one.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 *
 * @returns {Promise<Buffer>} The public key now in the signature slot.
 * @throws {Error} If a command fails.
 */
async function writeKey(transmit: Transmit, plan: SetupPlan): Promise<Buffer> {
  const source = plan.keySource;
  await putData(transmit, DATA_OBJECT_TAG.SIGNATURE_ATTRIBUTES, SECP256K1_ATTRIBUTES, WRITE_STEP.attributes.name);
  if (source.origin === 'card') {
    return await generateSignatureKey(transmit);
  }
  await importSignatureKey(transmit, source.key.key);
  return source.key.publicKey;
}

/**
 * Puts the key on the card with signals held back, asking to retry for as long as it fails.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 * @param {WriteHooks} hooks - Signal deferral, the retry question and progress.
 *
 * @returns {Promise<Buffer>} The public key now in the signature slot.
 * @throws {Error} `KEY_ABANDONED_MESSAGE[origin]` if the key step failed and the user declined (or cancelled) the
 * retry.
 */
async function putKeyOnCard(transmit: Transmit, plan: SetupPlan, hooks: WriteHooks): Promise<Buffer> {
  const { origin } = plan.keySource;
  hooks.progress(origin === 'card' ? WRITE_STEP.keyGeneration.progress : WRITE_STEP.keyImport.progress);
  try {
    return await hooks.deferWhile(() => writeKey(transmit, plan));
  } catch (error) {
    hooks.progress(errorMessage(error));
    if (await retryWanted(hooks.askRetry, origin)) {
      return putKeyOnCard(transmit, plan, hooks);
    }
    throw new Error(KEY_ABANDONED_MESSAGE[origin], { cause: error });
  }
}

/**
 * Lists the PUT DATA writes that follow the key: fingerprint and generation time, then the chosen settings.
 *
 * @param {SetupPlan} plan - The setup plan.
 * @param {Buffer} publicKey - The public key now in the signature slot.
 * @param {Buffer} generationTime - The encoded creation time (4 bytes, big-endian).
 *
 * @returns {KeySettingWrite[]} The writes, in order.
 */
function keySettingWrites(plan: SetupPlan, publicKey: Buffer, generationTime: Buffer): KeySettingWrite[] {
  const writes: KeySettingWrite[] = [
    {
      step: WRITE_STEP.fingerprint,
      tag: DATA_OBJECT_TAG.SIGNATURE_FINGERPRINT,
      data: computeFingerprint(publicKey, plan.createdAt),
    },
    { step: WRITE_STEP.generationTime, tag: DATA_OBJECT_TAG.SIGNATURE_GENERATION_TIME, data: generationTime },
  ];
  if (plan.settings.setTouchFixed) {
    writes.push({ step: WRITE_STEP.touch, tag: DATA_OBJECT_TAG.UIF_SIGNATURE, data: TOUCH_FIXED_UIF });
  }
  if (plan.settings.setPinOnce) {
    writes.push({ step: WRITE_STEP.pinOnce, tag: DATA_OBJECT_TAG.PW_STATUS, data: PIN_ONCE_STATUS });
  }
  return writes;
}

/**
 * Sends the writes that follow the key import or generation, stopping at the first failure.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {KeySettingWrite[]} writes - The writes, in order.
 * @param {WriteHooks['progress']} progress - Shows the progress line of each write, and the error of a failed one.
 *
 * @returns {Promise<KeySettingStepName | undefined>} The name of the failed step, or `undefined` when all succeeded.
 */
async function writeKeySettings(
  transmit: Transmit,
  writes: KeySettingWrite[],
  progress: WriteHooks['progress'],
): Promise<KeySettingStepName | undefined> {
  for (const { step, tag, data } of writes) {
    progress(step.progress);
    try {
      // biome-ignore lint/performance/noAwaitInLoops: each write must land before the next one is sent.
      await putData(transmit, tag, data, step.name);
    } catch (error) {
      progress(`The ${step.name} was not written: ${errorMessage(error)}`);
      return step.name;
    }
  }
  return undefined;
}

/**
 * Writes the key and settings to the card: VERIFY PW3, the KDF and the new PINs, the key (imported or generated on
 * the card, with signals held back and a retry loop), then its fingerprint and generation time, and the chosen touch
 * and PIN policies.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open setup session).
 * @param {SetupPlan} plan - What to write. The caller destroys the key and zeroes the PINs afterwards.
 * @param {WriteHooks} hooks - Signal deferral, the retry question and progress lines.
 *
 * @returns {Promise<WriteOutcome>} The public key now on the card, and the first later write that failed, if any.
 * @throws {Error} If the creation time does not fit in 32 bits (before anything is written), a step before the key
 * fails (naming it and what the PINs are now), or the key step failed and the user declined or cancelled the retry
 * (`KEY_ABANDONED_MESSAGE`).
 */
export async function writeSetup(transmit: Transmit, plan: SetupPlan, hooks: WriteHooks): Promise<WriteOutcome> {
  const generationTime = encodeCreationTime(plan.createdAt);
  await preparePins(transmit, plan, pinStepRunner(hooks.progress));
  const publicKey = await putKeyOnCard(transmit, plan, hooks);
  const writes = keySettingWrites(plan, publicKey, generationTime);
  return { publicKey, failedStep: await writeKeySettings(transmit, writes, hooks.progress) };
}
