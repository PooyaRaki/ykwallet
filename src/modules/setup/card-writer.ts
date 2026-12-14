import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import type { KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import { computeFingerprint, encodeCreationTime } from '#src/core/openpgp/fingerprint.ts';
import { PIN_ONCE_STATUS, TOUCH_FIXED_UIF, MAX_KEY_WRITE_ATTEMPTS } from '#src/modules/setup/setup.constants.ts';
import { DATA_OBJECT_TAG, DEFAULT_ADMIN_PIN, SECP256K1_ATTRIBUTES } from '#src/core/openpgp/openpgp.constants.ts';
import type {
  PinStep,
  PinStates,
  SetupPlan,
  WriteStep,
  WriteHooks,
  WriteOutcome,
  KeySettingStep,
  KeySettingWrite,
} from '#src/modules/setup/setup.types.ts';
import {
  putData,
  resetUserPin,
  changeAdminPin,
  verifyAdminPin,
  importSignatureKey,
  generateSignatureKey,
} from '#src/core/openpgp/openpgp-admin-commands.ts';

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
    return SETUP_MESSAGES.pinsUnchanged;
  }
  if (pins.user === 'factory' && pins.admin === 'factory') {
    return SETUP_MESSAGES.pinsFactory;
  }
  return SETUP_MESSAGES.pinsChanged(SETUP_MESSAGES.pinState.user[pins.user], SETUP_MESSAGES.pinState.admin[pins.admin]);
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
      throw new Error(SETUP_MESSAGES.stoppedAt(step.name, errorMessage(error), describePins(pins)), {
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
  await step(
    SETUP_MESSAGES.writeStep.kdf,
    () => putData(transmit, DATA_OBJECT_TAG.KDF, encoded, SETUP_MESSAGES.writeStep.kdf.name),
    {
      user: 'factory',
      admin: 'factory',
    },
  );
  const adminPin = currentAdminPin(plan);
  try {
    await step(SETUP_MESSAGES.writeStep.verifyAdminPin, () => verifyAdminPin(transmit, adminPin, kdf));
  } finally {
    adminPin.fill(0);
  }
  return kdf;
}

/**
 * Changes the admin PIN to the new one, if one was chosen, and verifies the new one.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 * @param {PinStep} step - Runs one step.
 * @param {KdfParameters} kdf - The KDF in force on the card now.
 *
 * @throws {Error} At the first failure, naming the step and what the PINs are now.
 */
async function setNewAdminPin(transmit: Transmit, plan: SetupPlan, step: PinStep, kdf: KdfParameters): Promise<void> {
  const { newAdminPin } = plan.pins;
  if (newAdminPin === undefined) {
    return;
  }
  const oldPin = currentAdminPin(plan);
  try {
    await step(SETUP_MESSAGES.writeStep.adminPin, () => changeAdminPin(transmit, oldPin, newAdminPin, kdf), {
      admin: 'new',
    });
  } finally {
    oldPin.fill(0);
  }
  await step(SETUP_MESSAGES.writeStep.verifyNewAdminPin, () => verifyAdminPin(transmit, newAdminPin, kdf));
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
  const { adminPin, newUserPin } = plan.pins;
  await step(SETUP_MESSAGES.writeStep.verifyAdminPin, () => verifyAdminPin(transmit, adminPin, plan.kdf));
  const kdf = plan.settings.enableKdf ? await turnOnKdf(transmit, plan, step) : plan.kdf;
  if (newUserPin !== undefined) {
    await step(SETUP_MESSAGES.writeStep.userPin, () => resetUserPin(transmit, newUserPin, kdf), { user: 'new' });
  }
  await setNewAdminPin(transmit, plan, step, kdf);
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
  await putData(
    transmit,
    DATA_OBJECT_TAG.SIGNATURE_ATTRIBUTES,
    SECP256K1_ATTRIBUTES,
    SETUP_MESSAGES.writeStep.attributes.name,
  );
  if (source.origin === 'card') {
    return await generateSignatureKey(transmit);
  }
  await importSignatureKey(transmit, source.key.key);
  return source.key.publicKey;
}

/**
 * Puts the key on the card with signals held back. On a failure it shows why and, while attempts are left, tries
 * again at once.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 * @param {WriteHooks} hooks - Signal deferral and progress.
 * @param {number} attemptsLeft - Attempts left, this one included (at least 1).
 *
 * @returns {Promise<Buffer>} The public key now in the signature slot.
 * @throws {Error} `SETUP_MESSAGES.keyAbandoned[origin]`, with the last failure as `cause`, if the last attempt fails.
 */
async function attemptKeyWrite(
  transmit: Transmit,
  plan: SetupPlan,
  hooks: WriteHooks,
  attemptsLeft: number,
): Promise<Buffer> {
  const { origin } = plan.keySource;
  hooks.progress(
    origin === 'card' ? SETUP_MESSAGES.writeStep.keyGeneration.progress : SETUP_MESSAGES.writeStep.keyImport.progress,
  );
  try {
    return await hooks.deferWhile(() => writeKey(transmit, plan));
  } catch (error) {
    hooks.progress(errorMessage(error));
    if (attemptsLeft <= 1) {
      throw new Error(SETUP_MESSAGES.keyAbandoned[origin], { cause: error });
    }
    return await attemptKeyWrite(transmit, plan, hooks, attemptsLeft - 1);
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
      step: 'fingerprint',
      tag: DATA_OBJECT_TAG.SIGNATURE_FINGERPRINT,
      data: computeFingerprint(publicKey, plan.createdAt),
    },
    {
      step: 'generationTime',
      tag: DATA_OBJECT_TAG.SIGNATURE_GENERATION_TIME,
      data: generationTime,
    },
  ];
  if (plan.settings.setTouchFixed) {
    writes.push({ step: 'touch', tag: DATA_OBJECT_TAG.UIF_SIGNATURE, data: TOUCH_FIXED_UIF });
  }
  if (plan.settings.setPinOnce) {
    writes.push({ step: 'pinOnce', tag: DATA_OBJECT_TAG.PW_STATUS, data: PIN_ONCE_STATUS });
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
 * @returns {Promise<KeySettingStep | undefined>} The failed step, or `undefined` when all succeeded.
 */
async function writeKeySettings(
  transmit: Transmit,
  writes: KeySettingWrite[],
  progress: WriteHooks['progress'],
): Promise<KeySettingStep | undefined> {
  for (const { step, tag, data } of writes) {
    const { name, progress: line } = SETUP_MESSAGES.writeStep[step];
    progress(line);
    try {
      await putData(transmit, tag, data, name);
    } catch (error) {
      progress(SETUP_MESSAGES.notWritten(name, errorMessage(error)));
      return step;
    }
  }
  return undefined;
}

/**
 * Writes the key and settings to the card: VERIFY PW3, the KDF and the new PINs, the key (imported or generated on
 * the card, with signals held back, tried up to 3 times), then its fingerprint and generation time, and the chosen touch
 * and PIN policies.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open setup session).
 * @param {SetupPlan} plan - What to write. The caller destroys the key and zeroes the PINs afterwards.
 * @param {WriteHooks} hooks - Signal deferral and progress lines.
 *
 * @returns {Promise<WriteOutcome>} The public key now on the card, and the first later write that failed, if any.
 * @throws {Error} If the creation time does not fit in 32 bits (before anything is written), a step before the key
 * fails (naming it and what the PINs are now), or the key step failed 3 times (`SETUP_MESSAGES.keyAbandoned`).
 */
export async function writeSetup(transmit: Transmit, plan: SetupPlan, hooks: WriteHooks): Promise<WriteOutcome> {
  const generationTime = encodeCreationTime(plan.createdAt);
  await preparePins(transmit, plan, pinStepRunner(hooks.progress));
  const publicKey = await attemptKeyWrite(transmit, plan, hooks, MAX_KEY_WRITE_ATTEMPTS);
  const writes = keySettingWrites(plan, publicKey, generationTime);
  return { publicKey, failedStep: await writeKeySettings(transmit, writes, hooks.progress) };
}
