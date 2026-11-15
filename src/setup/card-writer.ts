import { createKdfDo } from '#src/openpgp/kdf.ts';
import { computeFingerprint, encodeCreationTime } from '#src/openpgp/fingerprint.ts';
import { DATA_OBJECT_TAG } from '#src/openpgp/card.constants.ts';
import { DEFAULT_ADMIN_PIN, SECP256K1_ATTRIBUTES } from '#src/openpgp/openpgp.constants.ts';
import {
  changeAdminPin,
  importSignatureKey,
  putData,
  resetUserPin,
  verifyAdminPin,
} from '#src/openpgp/openpgp.admin-commands.ts';
import {
  ADMIN_PIN_AFTER_KDF_WRITE,
  IMPORT_ABANDONED_MESSAGE,
  PIN_ONCE_STATUS,
  PINS_CHANGED_NOTE,
  PINS_UNCHANGED_NOTE,
  TOUCH_FIXED_UIF,
  WRITE_STEP,
} from '#src/setup/setup.constants.ts';
import { errorMessage } from '#src/utils/text/error-message.ts';
import type { Transmit } from '#src/types/apdu.types.ts';
import type { KdfParameters } from '#src/types/card.types.ts';
import type {
  AdminPinAfterKdfWrite,
  KeySettingStepName,
  KeySettingWrite,
  PinStep,
  SetupPlan,
  WriteHooks,
  WriteOutcome,
} from '#src/types/setup.types.ts';

/**
 * Gives the admin PIN the card has right after PUT DATA F9.
 *
 * @param {Buffer} typedPin - The admin PIN typed for this run (not modified).
 * @param {AdminPinAfterKdfWrite} [mode] - What the card does to PW3 on a KDF write (default the configured one).
 *
 * @returns {Buffer} A new buffer with the PIN; the caller must zero it.
 */
export function adminPinAfterKdfWrite(
  typedPin: Buffer,
  mode: AdminPinAfterKdfWrite = ADMIN_PIN_AFTER_KDF_WRITE,
): Buffer {
  return mode === 'default' ? Buffer.from(DEFAULT_ADMIN_PIN, 'utf8') : Buffer.from(typedPin);
}

/**
 * Gives the admin PIN on the card once the KDF step (if any) is done.
 *
 * @param {SetupPlan} plan - The setup plan.
 *
 * @returns {Buffer} A new buffer with the PIN; the caller must zero it.
 */
function currentAdminPin(plan: SetupPlan): Buffer {
  return plan.settings.enableKdf ? adminPinAfterKdfWrite(plan.pins.adminPin) : Buffer.from(plan.pins.adminPin);
}

/**
 * Builds the runner of the steps before the key import. It remembers whether a PIN has changed, so a failure can say so.
 *
 * @param {WriteHooks['progress']} progress - Shows the progress line of each step.
 *
 * @returns {PinStep} Runs one step; on failure it throws an error naming the step and whether the PINs changed.
 */
function pinStepRunner(progress: WriteHooks['progress']): PinStep {
  let pinsChanged = false;
  return async (step, work, changesPins) => {
    progress(step.progress);
    try {
      await work();
    } catch (error) {
      const note = pinsChanged ? PINS_CHANGED_NOTE : PINS_UNCHANGED_NOTE;
      throw new Error(`Setup stopped at the ${step.name}: ${errorMessage(error)}. ${note}`, { cause: error });
    }
    pinsChanged ||= changesPins;
  };
}

/**
 * Turns the KDF on with fresh salts, then verifies the admin PIN the card now has, hashed with the new KDF.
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
  await step(WRITE_STEP.kdf, () => putData(transmit, DATA_OBJECT_TAG.KDF, encoded, WRITE_STEP.kdf.name), true);
  const adminPin = currentAdminPin(plan);
  try {
    await step(WRITE_STEP.verifyAdminPin, () => verifyAdminPin(transmit, adminPin, kdf), false);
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
 * @throws {Error} At the first failure, naming the step and whether the PINs changed.
 */
async function preparePins(transmit: Transmit, plan: SetupPlan, step: PinStep): Promise<void> {
  const { adminPin, newAdminPin, newUserPin } = plan.pins;
  await step(WRITE_STEP.verifyAdminPin, () => verifyAdminPin(transmit, adminPin, plan.kdf), false);
  const kdf = plan.settings.enableKdf ? await turnOnKdf(transmit, plan, step) : plan.kdf;
  if (newUserPin !== undefined) {
    await step(WRITE_STEP.userPin, () => resetUserPin(transmit, newUserPin, kdf), true);
  }
  if (newAdminPin !== undefined) {
    const oldPin = currentAdminPin(plan);
    try {
      await step(WRITE_STEP.adminPin, () => changeAdminPin(transmit, oldPin, newAdminPin, kdf), true);
    } finally {
      oldPin.fill(0);
    }
    await step(WRITE_STEP.verifyNewAdminPin, () => verifyAdminPin(transmit, newAdminPin, kdf), false);
  }
}

/**
 * Asks whether to retry the failed key import. A cancelled or failed question counts as giving up.
 *
 * @param {WriteHooks['askRetry']} askRetry - Asks the user.
 *
 * @returns {Promise<boolean>} `true` to try the import again.
 * @throws {Error} `IMPORT_ABANDONED_MESSAGE`, with the question's error as `cause`, if the question fails (Ctrl+C,
 * closed terminal).
 */
async function retryWanted(askRetry: WriteHooks['askRetry']): Promise<boolean> {
  try {
    return await askRetry();
  } catch (cause) {
    throw new Error(IMPORT_ABANDONED_MESSAGE, { cause });
  }
}

/**
 * Writes the key attributes and imports the key, with signals held back, asking to retry for as long as it fails.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 * @param {WriteHooks} hooks - Signal deferral, the retry question and progress.
 *
 * @throws {Error} `IMPORT_ABANDONED_MESSAGE` if the import failed and the user declined (or cancelled) the retry.
 */
async function importKey(transmit: Transmit, plan: SetupPlan, hooks: WriteHooks): Promise<void> {
  hooks.progress(WRITE_STEP.keyImport.progress);
  try {
    await hooks.deferWhile(async () => {
      await putData(transmit, DATA_OBJECT_TAG.SIGNATURE_ATTRIBUTES, SECP256K1_ATTRIBUTES, WRITE_STEP.attributes.name);
      await importSignatureKey(transmit, plan.key.key);
    });
  } catch (error) {
    hooks.progress(errorMessage(error));
    if (await retryWanted(hooks.askRetry)) {
      return importKey(transmit, plan, hooks);
    }
    throw new Error(IMPORT_ABANDONED_MESSAGE, { cause: error });
  }
}

/**
 * Lists the PUT DATA writes that follow the import: fingerprint and generation time, then the chosen settings.
 *
 * @param {SetupPlan} plan - The setup plan.
 *
 * @returns {KeySettingWrite[]} The writes, in order.
 * @throws {Error} If the creation time does not fit in 32 bits.
 */
function keySettingWrites(plan: SetupPlan): KeySettingWrite[] {
  const writes: KeySettingWrite[] = [
    {
      step: WRITE_STEP.fingerprint,
      tag: DATA_OBJECT_TAG.SIGNATURE_FINGERPRINT,
      data: computeFingerprint(plan.key.publicKey, plan.createdAt),
    },
    {
      step: WRITE_STEP.generationTime,
      tag: DATA_OBJECT_TAG.SIGNATURE_GENERATION_TIME,
      data: encodeCreationTime(plan.createdAt),
    },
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
 * Sends the writes that follow the import, stopping at the first failure.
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
 * Writes the prepared key and settings to the card: VERIFY PW3, the KDF and the new PINs, the key (with signals held
 * back and a retry loop), then its fingerprint and generation time, and the chosen touch and PIN policies.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open setup session).
 * @param {SetupPlan} plan - What to write. The caller destroys the key and zeroes the PINs afterwards.
 * @param {WriteHooks} hooks - Signal deferral, the retry question and progress lines.
 *
 * @returns {Promise<WriteOutcome>} The key is written; `failedStep` names the first later write that failed, if any.
 * @throws {Error} If a step before the key fails (naming it and whether the PINs changed), or the import failed and
 * the user declined or cancelled the retry (`IMPORT_ABANDONED_MESSAGE`).
 */
export async function writeSetup(transmit: Transmit, plan: SetupPlan, hooks: WriteHooks): Promise<WriteOutcome> {
  const writes = keySettingWrites(plan);
  await preparePins(transmit, plan, pinStepRunner(hooks.progress));
  await importKey(transmit, plan, hooks);
  return { keyWritten: true, failedStep: await writeKeySettings(transmit, writes, hooks.progress) };
}
