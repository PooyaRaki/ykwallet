import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { ApduStatusError } from '#src/core/apdu/apdu-response.ts';
import type { DerivedKeys } from '#src/core/crypto/crypto.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { fixTouchPolicies } from '#src/modules/setup/touch-protection.ts';
import type { KeySlot, KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import { computeFingerprint, encodeCreationTime } from '#src/core/openpgp/fingerprint.ts';
import { PIN_ONCE_STATUS, MAX_KEY_WRITE_ATTEMPTS } from '#src/modules/setup/setup.constants.ts';
import {
  KEY_SLOT,
  DATA_OBJECT_TAG,
  DEFAULT_ADMIN_PIN,
  RESETTING_CODE_BYTES,
  SECP256K1_ATTRIBUTES,
} from '#src/core/openpgp/openpgp.constants.ts';
import {
  putData,
  importKey,
  generateKey,
  resetUserPin,
  changeAdminPin,
  verifyAdminPin,
  replaceResettingCode,
} from '#src/core/openpgp/openpgp-admin-commands.ts';
import type {
  PinStep,
  KeyOrigin,
  PinStates,
  SetupPlan,
  WriteStep,
  WriteHooks,
  KeysWritten,
  WriteOutcome,
  KeySettingStep,
  KeySettingWrite,
  KeyWriteAttempt,
} from '#src/modules/setup/setup.types.ts';

/**
 * Gives the admin PIN on the card once the KDF step (if any) is done: writing the KDF-DO resets it to the factory
 * default, so on a card that had no KDF it is `12345678` (to be hashed with the new KDF).
 *
 * @param {SetupPlan} plan - The setup plan.
 *
 * @returns {Buffer} A new buffer with the PIN; the caller must zero it.
 */
function currentAdminPin(plan: SetupPlan): Buffer {
  return plan.kdf.kind === 'none' ? Buffer.from(DEFAULT_ADMIN_PIN, 'utf8') : Buffer.from(plan.pins.adminPin);
}

/**
 * Says what the PINs on the card are, for an error that stops setup before the key step.
 *
 * @param {PinStates} pins - What each PIN is now.
 *
 * @returns {string} What the PINs are and that no key was written, then whether the Resetting Code the card came with
 * may still work. It names a factory PIN (a public default), never a PIN typed in this run.
 */
function describePins(pins: PinStates): string {
  if (pins.user === 'unchanged' && pins.admin === 'unchanged') {
    return SETUP_MESSAGES.pinsUnchanged;
  }
  const { pinState, pinsFactory, pinsChanged, oldResettingCode } = SETUP_MESSAGES;
  const state =
    pins.user === 'factory' && pins.admin === 'factory'
      ? pinsFactory
      : pinsChanged(pinState.user[pins.user], pinState.admin[pins.admin]);
  return pins.resettingCode === 'old' ? `${state} ${oldResettingCode}` : state;
}

/**
 * Says what the PINs on the card are after a step failed. A status word means the card refused the step, so nothing
 * changed. On any other error, such as an unplugged card, its answer is lost and the step may have worked, so both
 * outcomes are named.
 *
 * @param {unknown} error - What the step failed with.
 * @param {PinStates} pins - What each PIN was before the step.
 * @param {Partial<PinStates>} changes - What the step makes of the PINs when it works.
 *
 * @returns {string} The PINs, or the PINs for both outcomes.
 */
function describePinsAfter(error: unknown, pins: PinStates, changes: Partial<PinStates>): string {
  const before = describePins(pins);
  if (error instanceof ApduStatusError || Object.keys(changes).length === 0) {
    return before;
  }
  return SETUP_MESSAGES.pinsUncertain(before, describePins({ ...pins, ...changes }));
}

/**
 * Builds the runner of the steps before the key step. It tracks what each PIN is, so a failure can say so.
 *
 * @param {WriteHooks['progress']} progress - Shows the progress line of each step.
 * @param {boolean} hasResettingCode - Whether the card came with a usable Resetting Code.
 *
 * @returns {PinStep} Runs one step; on failure it throws an error naming the step and what the PINs are now.
 */
function pinStepRunner(progress: WriteHooks['progress'], hasResettingCode: boolean): PinStep {
  let pins: PinStates = { user: 'unchanged', admin: 'unchanged', resettingCode: hasResettingCode ? 'old' : 'none' };
  return async (step: WriteStep, work: () => Promise<void>, changes: Partial<PinStates> = {}) => {
    progress(step.progress);
    try {
      await work();
    } catch (error) {
      const state = describePinsAfter(error, pins, changes);
      throw new Error(SETUP_MESSAGES.stoppedAt(step.name, errorMessage(error), state), { cause: error });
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
 * Changes the admin PIN to the new one and verifies it.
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
 * Replaces the Resetting Code the card came with, if it had one, by a random one that is kept nowhere, so
 * only the admin PIN can set a new user PIN.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 * @param {PinStep} step - Runs one step.
 * @param {KdfParameters} kdf - The KDF in force on the card now.
 *
 * @throws {Error} If the write fails, naming the step and what the PINs are now.
 */
async function dropResettingCode(
  transmit: Transmit,
  plan: SetupPlan,
  step: PinStep,
  kdf: KdfParameters,
): Promise<void> {
  if (!plan.hasResettingCode) {
    return;
  }
  const code = plan.random(RESETTING_CODE_BYTES);
  try {
    await step(SETUP_MESSAGES.writeStep.resettingCode, () => replaceResettingCode(transmit, code, kdf), {
      resettingCode: 'new',
    });
  } finally {
    code.fill(0);
  }
}

/**
 * Verifies the admin PIN, turns the KDF on unless it already is, sets both new PINs, replaces a Resetting Code the card
 * came with, and makes the user PIN valid for one signature only, leaving PW3 verified. All of it comes before the
 * keys, so no key is written to a card without it.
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
  const kdf = plan.kdf.kind === 'none' ? await turnOnKdf(transmit, plan, step) : plan.kdf;
  await step(SETUP_MESSAGES.writeStep.userPin, () => resetUserPin(transmit, newUserPin, kdf), { user: 'new' });
  await setNewAdminPin(transmit, plan, step, kdf);
  await dropResettingCode(transmit, plan, step, kdf);
  const { pinOnce } = SETUP_MESSAGES.writeStep;
  await step(pinOnce, () => putData(transmit, DATA_OBJECT_TAG.PW_STATUS, PIN_ONCE_STATUS, pinOnce.name));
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
 * Picks the error for a key step that failed for good, by what it may have left on the card.
 *
 * @param {KeyOrigin} origin - Where the keys are made.
 * @param {KeysWritten} written - The keys any attempt wrote.
 *
 * @returns {string} The message, with what to do about it.
 */
function keyStepFailure(origin: KeyOrigin, written: KeysWritten): string {
  if (written === 'both') {
    return SETUP_MESSAGES.settingNotOn(SETUP_MESSAGES.writeStep.touch.name);
  }
  return written === 'signature' && origin !== 'card'
    ? SETUP_MESSAGES.keyPartlyWritten[origin]
    : SETUP_MESSAGES.keyAbandoned[origin];
}

/**
 * Puts both keys on the card and sets their touch policy to `fixed`, with signals held back, as one step: a signal
 * never leaves a key without its touch policy. On a failure it shows why and, while attempts are left, tries the
 * whole step again at once.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SetupPlan} plan - The setup plan.
 * @param {WriteHooks} hooks - Signal deferral and progress.
 * @param {KeyWriteAttempt} attempt - Attempts left, this one included (at least 1), and the keys earlier attempts
 * already wrote.
 *
 * @returns {Promise<Readonly<Record<KeySlot, Buffer>>>} The public keys now in both slots.
 * @throws {Error} The message of {@link keyStepFailure}, with the last failure as `cause`, if the last attempt fails.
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
  let { written } = attempt;
  try {
    return await hooks.deferWhile(async () => {
      const publicKeys = await writeKeys(transmit, plan, () => {
        written = written === 'both' ? written : 'signature';
      });
      written = 'both';
      await fixTouchPolicies(transmit, hooks.progress);
      return publicKeys;
    });
  } catch (error) {
    hooks.progress(errorMessage(error));
    if (attempt.left <= 1) {
      throw new Error(keyStepFailure(origin, written), { cause: error });
    }
    return await attemptKeyWrite(transmit, plan, hooks, { left: attempt.left - 1, written });
  }
}

/**
 * Lists the PUT DATA writes that follow the keys: each slot's fingerprint and generation time (the same creation
 * time for both).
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
  return [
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
 * Writes the settings and keys to the card: VERIFY PW3, the KDF, the new PINs and the PIN policy, then both keys
 * (imported or generated on the card) with their touch policy (signals held back, tried up to 3 times as one step),
 * then their fingerprints and generation times.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open setup session).
 * @param {SetupPlan} plan - What to write. The caller destroys the key and zeroes the PINs afterwards.
 * @param {WriteHooks} hooks - Signal deferral and progress lines.
 *
 * @returns {Promise<WriteOutcome>} The public keys now on the card, and the first later write that failed, if any.
 * @throws {Error} If the creation time does not fit in 32 bits (before anything is written), a step before the key
 * fails (naming it and what the PINs are now), or the key step failed 3 times.
 */
export async function writeSetup(transmit: Transmit, plan: SetupPlan, hooks: WriteHooks): Promise<WriteOutcome> {
  const generationTime = encodeCreationTime(plan.createdAt);
  await preparePins(transmit, plan, pinStepRunner(hooks.progress, plan.hasResettingCode));
  const firstAttempt = { left: MAX_KEY_WRITE_ATTEMPTS, written: 'none' } as const;
  const publicKeys = await attemptKeyWrite(transmit, plan, hooks, firstAttempt);
  const writes = keySettingWrites(plan, publicKeys, generationTime);
  return { publicKeys, failedStep: await writeKeySettings(transmit, writes, hooks.progress) };
}
