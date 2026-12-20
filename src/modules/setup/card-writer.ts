import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import type { DerivedKeys } from '#src/core/crypto/crypto.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import type { KeySlot, KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import { computeFingerprint, encodeCreationTime } from '#src/core/openpgp/fingerprint.ts';
import { PIN_ONCE_STATUS, TOUCH_FIXED_UIF, MAX_KEY_WRITE_ATTEMPTS } from '#src/modules/setup/setup.constants.ts';
import {
  KEY_SLOT,
  DATA_OBJECT_TAG,
  DEFAULT_ADMIN_PIN,
  SECP256K1_ATTRIBUTES,
} from '#src/core/openpgp/openpgp.constants.ts';
import {
  putData,
  importKey,
  generateKey,
  resetUserPin,
  changeAdminPin,
  verifyAdminPin,
} from '#src/core/openpgp/openpgp-admin-commands.ts';
import type {
  PinStep,
  PinStates,
  SetupPlan,
  WriteStep,
  WriteHooks,
  WriteOutcome,
  KeySettingStep,
  KeySettingWrite,
  KeyWriteAttempt,
} from '#src/modules/setup/setup.types.ts';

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
 * Imports derived keys: the Ethereum key into the signature slot, then the Bitcoin key into the authentication slot.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {DerivedKeys} keys - The derived keys; the caller owns and zeroes them.
 * @param {() => void} onSignatureKey - Called once the Ethereum key is imported, before the Bitcoin key is.
 *
 * @returns {Promise<Readonly<Record<KeySlot, Buffer>>>} The public keys now in both slots.
 * @throws {Error} If a command fails.
 */
async function importKeys(
  transmit: Transmit,
  keys: DerivedKeys,
  onSignatureKey: () => void,
): Promise<Readonly<Record<KeySlot, Buffer>>> {
  await importKey(transmit, 'signature', keys.ethereum.key);
  onSignatureKey();
  await importKey(transmit, 'authentication', keys.bitcoin.key);
  return { signature: keys.ethereum.publicKey, authentication: keys.bitcoin.publicKey };
}

/**
 * Writes both slots' key attributes (`C1`, then `C3`), then imports the derived keys or has the card generate them:
 * the Ethereum key in the signature slot, then the Bitcoin key in the authentication slot.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 * @param {() => void} onSignatureKey - Called once the Ethereum key is imported, before the Bitcoin key is.
 *
 * @returns {Promise<Readonly<Record<KeySlot, Buffer>>>} The public keys now in both slots.
 * @throws {Error} If a command fails.
 */
async function writeKeys(
  transmit: Transmit,
  plan: SetupPlan,
  onSignatureKey: () => void,
): Promise<Readonly<Record<KeySlot, Buffer>>> {
  const source = plan.keySource;
  const { name } = SETUP_MESSAGES.writeStep.attributes;
  await putData(transmit, DATA_OBJECT_TAG.SIGNATURE_ATTRIBUTES, SECP256K1_ATTRIBUTES, name);
  await putData(transmit, DATA_OBJECT_TAG.AUTHENTICATION_ATTRIBUTES, SECP256K1_ATTRIBUTES, name);
  if (source.origin === 'card') {
    const signature = await generateKey(transmit, 'signature');
    return { signature, authentication: await generateKey(transmit, 'authentication') };
  }
  return await importKeys(transmit, source.keys, onSignatureKey);
}

/**
 * Puts both keys on the card with signals held back, as one step. On a failure it shows why and, while attempts are
 * left, tries the whole step again at once.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 * @param {WriteHooks} hooks - Signal deferral and progress.
 * @param {KeyWriteAttempt} attempt - Attempts left, this one included (at least 1), and whether an earlier attempt
 * already imported the Ethereum key.
 *
 * @returns {Promise<Readonly<Record<KeySlot, Buffer>>>} The public keys now in both slots.
 * @throws {Error} `SETUP_MESSAGES.keyPartlyWritten[origin]` if an imported Ethereum key may be on the card, else
 * `SETUP_MESSAGES.keyAbandoned[origin]`, with the last failure as `cause`, if the last attempt fails.
 */
async function attemptKeyWrite(
  transmit: Transmit,
  plan: SetupPlan,
  hooks: WriteHooks,
  attempt: KeyWriteAttempt,
): Promise<Readonly<Record<KeySlot, Buffer>>> {
  const { origin } = plan.keySource;
  hooks.progress(
    origin === 'card' ? SETUP_MESSAGES.writeStep.keyGeneration.progress : SETUP_MESSAGES.writeStep.keyImport.progress,
  );
  let { isSignatureKeyWritten } = attempt;
  try {
    return await hooks.deferWhile(() =>
      writeKeys(transmit, plan, () => {
        isSignatureKeyWritten = true;
      }),
    );
  } catch (error) {
    hooks.progress(errorMessage(error));
    if (attempt.left <= 1) {
      const message =
        isSignatureKeyWritten && origin !== 'card'
          ? SETUP_MESSAGES.keyPartlyWritten[origin]
          : SETUP_MESSAGES.keyAbandoned[origin];
      throw new Error(message, { cause: error });
    }
    return await attemptKeyWrite(transmit, plan, hooks, { left: attempt.left - 1, isSignatureKeyWritten });
  }
}

/**
 * Lists the PUT DATA writes that follow the keys: each slot's fingerprint and generation time (the same creation
 * time for both), then the chosen settings.
 *
 * @param {SetupPlan} plan - The setup plan.
 * @param {Readonly<Record<KeySlot, Buffer>>} publicKeys - The public keys now in both slots.
 * @param {Buffer} generationTime - The encoded creation time (4 bytes, big-endian).
 *
 * @returns {KeySettingWrite[]} The writes, in order.
 */
function keySettingWrites(
  plan: SetupPlan,
  publicKeys: Readonly<Record<KeySlot, Buffer>>,
  generationTime: Buffer,
): KeySettingWrite[] {
  const { signature, authentication } = KEY_SLOT;
  const writes: KeySettingWrite[] = [
    {
      step: 'fingerprint',
      tag: signature.fingerprint,
      data: computeFingerprint(publicKeys.signature, plan.createdAt),
    },
    { step: 'generationTime', tag: signature.generationTime, data: generationTime },
    {
      step: 'authFingerprint',
      tag: authentication.fingerprint,
      data: computeFingerprint(publicKeys.authentication, plan.createdAt),
    },
    { step: 'authGenerationTime', tag: authentication.generationTime, data: generationTime },
  ];
  if (plan.settings.setTouchFixed) {
    writes.push({ step: 'touch', tag: signature.uif, data: TOUCH_FIXED_UIF });
    writes.push({ step: 'authTouch', tag: authentication.uif, data: TOUCH_FIXED_UIF });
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
 * Writes the keys and settings to the card: VERIFY PW3, the KDF and the new PINs, both keys (imported or generated on
 * the card, with signals held back, tried up to 3 times as one step), then their fingerprints and generation times,
 * and the chosen touch and PIN policies.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open setup session).
 * @param {SetupPlan} plan - What to write. The caller destroys the key and zeroes the PINs afterwards.
 * @param {WriteHooks} hooks - Signal deferral and progress lines.
 *
 * @returns {Promise<WriteOutcome>} The public keys now on the card, and the first later write that failed, if any.
 * @throws {Error} If the creation time does not fit in 32 bits (before anything is written), a step before the key
 * fails (naming it and what the PINs are now), or the key step failed 3 times (`SETUP_MESSAGES.keyAbandoned`).
 */
export async function writeSetup(transmit: Transmit, plan: SetupPlan, hooks: WriteHooks): Promise<WriteOutcome> {
  const generationTime = encodeCreationTime(plan.createdAt);
  await preparePins(transmit, plan, pinStepRunner(hooks.progress));
  const firstAttempt = { left: MAX_KEY_WRITE_ATTEMPTS, isSignatureKeyWritten: false };
  const publicKeys = await attemptKeyWrite(transmit, plan, hooks, firstAttempt);
  const writes = keySettingWrites(plan, publicKeys, generationTime);
  return { publicKeys, failedStep: await writeKeySettings(transmit, writes, hooks.progress) };
}
