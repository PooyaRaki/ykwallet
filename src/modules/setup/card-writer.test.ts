import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { addressOf } from '#src/testing/address-of.ts';
import { writeHeaders } from '#src/testing/setup-run.ts';
import { parseKdfDo } from '#src/core/openpgp/card-data.ts';
import { fakeBytes, fakeNewPin } from '#src/testing/faker.ts';
import { checkSetup } from '#src/modules/setup/setup-check.ts';
import { writeSetup } from '#src/modules/setup/card-writer.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import type { FakeSetupCard } from '#src/testing/testing.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { computeFingerprint } from '#src/core/openpgp/fingerprint.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { createKdfDo, derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import type { KeySource, SetupPlan } from '#src/modules/setup/setup.types.ts';
import { signalHoldLog, recordingHooks } from '#src/testing/recording-hooks.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN } from '#src/core/openpgp/openpgp.constants.ts';
import { seedKeysOf, fakeSetupPlan, plannedPublicKeys } from '#src/testing/fake-setup-plan.ts';
import { TOUCH_FIXED_UIF, MAX_KEY_WRITE_ATTEMPTS } from '#src/modules/setup/setup.constants.ts';

const {
  VERIFY_PW3,
  PUT_KDF,
  RESET_PW1,
  CHANGE_PW3,
  PUT_ATTRIBUTES,
  IMPORT,
  PUT_FINGERPRINT,
  PUT_GENERATION_TIME,
  PUT_UIF,
  PUT_PW_STATUS,
  PUT_AUTH_UIF,
  PUT_AUTH_ATTRIBUTES,
  PUT_AUTH_FINGERPRINT,
  PUT_AUTH_GENERATION_TIME,
}: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

/** The commands that write to a card without KDF, in order. */
const WRITE_ORDER: readonly string[] = [
  VERIFY_PW3,
  PUT_KDF,
  VERIFY_PW3,
  RESET_PW1,
  CHANGE_PW3,
  VERIFY_PW3,
  PUT_PW_STATUS,
  PUT_ATTRIBUTES,
  PUT_AUTH_ATTRIBUTES,
  IMPORT,
  IMPORT,
  PUT_UIF,
  PUT_AUTH_UIF,
  PUT_FINGERPRINT,
  PUT_GENERATION_TIME,
  PUT_AUTH_FINGERPRINT,
  PUT_AUTH_GENERATION_TIME,
];

/**
 * Writes a plan to a fresh fake setup card.
 *
 * @returns {Promise<{ card: FakeSetupCard; plan: SetupPlan }>} The card after the write, and the plan written.
 */
async function writeFullSetup(): Promise<{ card: FakeSetupCard; plan: SetupPlan }> {
  const card = fakeSetupCard();
  const plan = fakeSetupPlan(card.adminPin);
  await writeSetup(card.transmit, plan, recordingHooks());
  return { card, plan };
}

describe('writeSetup', () => {
  it('writes everything in order, and the card then passes the check', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(card.adminPin);
    const outcome = await writeSetup(card.transmit, plan, recordingHooks());
    expect(outcome).toStrictEqual({ publicKeys: plannedPublicKeys(plan), failedStep: undefined });
    expect(writeHeaders(card.headers)).toStrictEqual(WRITE_ORDER);
    const { ethereum, bitcoin } = seedKeysOf(plan);
    const expected = { ethereum: addressOf(ethereum.publicKey), bitcoin: bitcoin.publicKey };
    await checkSetup(card.transmit, expected, 'seed');
  });

  it('names every step in the progress lines, and never shows a PIN', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(card.adminPin);
    const hooks = recordingHooks();
    await writeSetup(card.transmit, plan, hooks);
    const steps = [
      SETUP_MESSAGES.writeStep.verifyAdminPin,
      SETUP_MESSAGES.writeStep.kdf,
      SETUP_MESSAGES.writeStep.verifyAdminPin,
      SETUP_MESSAGES.writeStep.userPin,
      SETUP_MESSAGES.writeStep.adminPin,
      SETUP_MESSAGES.writeStep.verifyNewAdminPin,
      SETUP_MESSAGES.writeStep.pinOnce,
      SETUP_MESSAGES.writeStep.keyImport,
      SETUP_MESSAGES.writeStep.touch,
      SETUP_MESSAGES.writeStep.authTouch,
      SETUP_MESSAGES.writeStep.fingerprint,
      SETUP_MESSAGES.writeStep.generationTime,
      SETUP_MESSAGES.writeStep.authFingerprint,
      SETUP_MESSAGES.writeStep.authGenerationTime,
    ];
    expect(hooks.lines).toStrictEqual(steps.map((step) => step.progress));
    for (const pin of [plan.pins.adminPin, plan.pins.newAdminPin, plan.pins.newUserPin]) {
      expect(hooks.lines.join('\n')).not.toContain(pin.toString());
    }
  });
});

describe('writeSetup values written', () => {
  it('writes the new PINs hashed with the new KDF', async () => {
    const { card, plan } = await writeFullSetup();
    const kdf = parseKdfDo(card.state.kdfDo);
    expect(kdf.kind).toBe('iterated-salted-s2k');
    expect(card.state.adminVerifier).toStrictEqual(derivePinVerifier(plan.pins.newAdminPin, kdf, 'admin'));
    expect(card.state.userVerifier).toStrictEqual(derivePinVerifier(plan.pins.newUserPin, kdf));
  });

  it('writes the key with its fingerprint and generation time, and turns on touch and the PIN policy', async () => {
    const { card, plan } = await writeFullSetup();
    expect(card.state.publicKey).toStrictEqual(seedKeysOf(plan).ethereum.publicKey);
    expect(card.state.fingerprint).toStrictEqual(
      computeFingerprint(seedKeysOf(plan).ethereum.publicKey, plan.createdAt),
    );
    const time = Buffer.alloc(4);
    time.writeUInt32BE(plan.createdAt);
    expect(card.state.generationTime).toStrictEqual(time);
    expect(card.state.uif).toStrictEqual(hexBytes('02 20'));
    expect(card.state.pinValidity).toBe(0x00);
  });

  it('keeps a KDF that is already on, and still sets both PINs and the PIN policy', async () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    const card = fakeSetupCard({ kdfDo: encoded });
    const plan = fakeSetupPlan(card.adminPin, { kdf });
    await writeSetup(card.transmit, plan, recordingHooks());
    expect(card.headers.slice(0, 5)).toStrictEqual([VERIFY_PW3, RESET_PW1, CHANGE_PW3, VERIFY_PW3, PUT_PW_STATUS]);
    expect(card.state.adminVerifier).toStrictEqual(derivePinVerifier(plan.pins.newAdminPin, kdf, 'admin'));
    expect(card.state.userVerifier).toStrictEqual(derivePinVerifier(plan.pins.newUserPin, kdf));
    expect(card.state.pinValidity).toBe(0x00);
  });

  it('refuses a creation time that does not fit in 32 bits before writing anything', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(card.adminPin, { createdAt: 2 ** 32 });
    await expect(writeSetup(card.transmit, plan, recordingHooks())).rejects.toThrow('Creation time');
    expect(card.headers).toStrictEqual([]);
  });
});

describe('writeSetup key import', () => {
  it.each([PUT_ATTRIBUTES, IMPORT])(
    'tries the key import again, without asking, after %s fails once',
    async (header) => {
      const card = fakeSetupCard({ failOn: header, failTimes: 1 });
      const hooks = recordingHooks();
      const outcome = await writeSetup(card.transmit, fakeSetupPlan(card.adminPin), hooks);
      expect(outcome.failedStep).toBeUndefined();
      expect(hooks.lines.filter((line) => line === SETUP_MESSAGES.writeStep.keyImport.progress)).toHaveLength(2);
      expect(card.headers.filter((sent) => sent === IMPORT)).toHaveLength(header === IMPORT ? 3 : 2);
      expect(card.state.publicKey).toBeDefined();
    },
  );

  it('succeeds on the last of 3 attempts', async () => {
    const card = fakeSetupCard({ failOn: IMPORT, failTimes: MAX_KEY_WRITE_ATTEMPTS - 1 });
    const outcome = await writeSetup(card.transmit, fakeSetupPlan(card.adminPin), recordingHooks());
    expect(outcome.failedStep).toBeUndefined();
    expect(card.headers.filter((sent) => sent === IMPORT)).toHaveLength(MAX_KEY_WRITE_ATTEMPTS + 1);
  });

  it('gives up after 3 failed attempts, keeping the last failure as the cause: nothing more is written', async () => {
    const card = fakeSetupCard({ failOn: IMPORT });
    const hooks = recordingHooks();
    const error = await resultOrError(writeSetup(card.transmit, fakeSetupPlan(card.adminPin), hooks));
    expect(error).toBeInstanceOf(Error);
    expect(error).toHaveProperty('message', SETUP_MESSAGES.keyAbandoned.seed);
    expect(error).toHaveProperty('cause', expect.any(Error));
    expect(card.headers.filter((sent) => sent === IMPORT)).toHaveLength(MAX_KEY_WRITE_ATTEMPTS);
    expect(card.headers.at(-1)).toBe(IMPORT);
    expect(card.state.publicKey).toBeUndefined();
  });
});

describe('writeSetup restored key import', () => {
  it('says to keep the seed phrase when every import of a restored key fails', async () => {
    const card = fakeSetupCard({ failOn: IMPORT });
    const plan = fakeSetupPlan(card.adminPin);
    const keySource: KeySource = { origin: 'restore', keys: seedKeysOf(plan) };
    const error = await resultOrError(writeSetup(card.transmit, { ...plan, keySource }, recordingHooks()));
    expect(error).toHaveProperty('message', SETUP_MESSAGES.keyAbandoned.restore);
    expect(SETUP_MESSAGES.keyAbandoned.restore).not.toContain('Destroy');
    expect(card.state.publicKey).toBeUndefined();
  });
});

describe('writeSetup around the key import', () => {
  it('holds signals back from PUT C1 until both keys require a touch, and only there', async () => {
    const card = fakeSetupCard();
    const { hooks, transmit, events } = signalHoldLog(card.transmit);
    await writeSetup(transmit, fakeSetupPlan(card.adminPin), hooks);
    const start = WRITE_ORDER.indexOf(PUT_ATTRIBUTES);
    const end = WRITE_ORDER.indexOf(PUT_FINGERPRINT);
    expect(writeHeaders(events)).toStrictEqual([
      ...WRITE_ORDER.slice(0, start),
      'signals held',
      ...WRITE_ORDER.slice(start, end),
      'signals handled',
      ...WRITE_ORDER.slice(end),
    ]);
  });

  it.each([
    [PUT_FINGERPRINT, 'fingerprint'],
    [PUT_GENERATION_TIME, 'generationTime'],
    [PUT_AUTH_FINGERPRINT, 'authFingerprint'],
    [PUT_AUTH_GENERATION_TIME, 'authGenerationTime'],
  ] as const)(
    'when %s fails after the import, reports "%s" and stops; the key stays on the card',
    async (header, step) => {
      const card = fakeSetupCard({ failOn: header });
      const plan = fakeSetupPlan(card.adminPin);
      const hooks = recordingHooks();
      const outcome = await writeSetup(card.transmit, plan, hooks);
      expect(outcome).toStrictEqual({ publicKeys: plannedPublicKeys(plan), failedStep: step });
      expect(card.headers.at(-1)).toBe(header);
      expect(card.state.publicKey).toStrictEqual(seedKeysOf(plan).ethereum.publicKey);
      expect(card.state.authPublicKey).toStrictEqual(seedKeysOf(plan).bitcoin.publicKey);
      expect(hooks.lines.at(-1)).toContain(SETUP_MESSAGES.writeStep[step].name);
    },
  );
});

describe('writeSetup touch policy', () => {
  it.each([PUT_UIF, PUT_AUTH_UIF])('tries the whole key step again when %s fails once', async (header) => {
    const card = fakeSetupCard({ failOn: header, failTimes: 1 });
    const outcome = await writeSetup(card.transmit, fakeSetupPlan(card.adminPin), recordingHooks());
    expect(outcome.failedStep).toBeUndefined();
    expect(card.headers.filter((sent) => sent === IMPORT)).toHaveLength(4);
    expect(card.state.uif).toStrictEqual(TOUCH_FIXED_UIF);
    expect(card.state.authUif).toStrictEqual(TOUCH_FIXED_UIF);
  });

  it.each([PUT_UIF, PUT_AUTH_UIF])('stops with an error when %s fails on every attempt', async (header) => {
    const card = fakeSetupCard({ failOn: header });
    const error = await resultOrError(writeSetup(card.transmit, fakeSetupPlan(card.adminPin), recordingHooks()));
    expect(error).toHaveProperty('message', SETUP_MESSAGES.settingNotOn(SETUP_MESSAGES.writeStep.touch.name));
    expect(card.headers.filter((sent) => sent === header)).toHaveLength(MAX_KEY_WRITE_ATTEMPTS);
    expect(card.headers).not.toContain(PUT_FINGERPRINT);
  });
});

describe('writeSetup PIN state after a failure', () => {
  it('stops before the key on a wrong admin PIN, and says the PINs are unchanged', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(Buffer.from(fakeNewPin('admin')));
    const error = writeSetup(card.transmit, plan, recordingHooks());
    await expect(error).rejects.toThrow(SETUP_MESSAGES.writeStep.verifyAdminPin.name);
    await expect(error).rejects.toThrow(SETUP_MESSAGES.pinsUnchanged);
    expect(card.headers).toStrictEqual([VERIFY_PW3]);
  });

  it('says the PINs are the factory defaults when a step fails after the KDF write, before a new PIN is set', async () => {
    const card = fakeSetupCard({ failOn: RESET_PW1 });
    const error = writeSetup(card.transmit, fakeSetupPlan(card.adminPin), recordingHooks());
    await expect(error).rejects.toThrow(SETUP_MESSAGES.writeStep.userPin.name);
    await expect(error).rejects.toThrow(SETUP_MESSAGES.pinsFactory);
    await expect(error).rejects.toThrow(`(user ${DEFAULT_USER_PIN}, admin ${DEFAULT_ADMIN_PIN})`);
    expect(card.headers).not.toContain(PUT_ATTRIBUTES);
  });

  it('says which PIN changed when the new admin PIN fails after the KDF write and the new user PIN', async () => {
    const card = fakeSetupCard({ failOn: CHANGE_PW3 });
    const error = writeSetup(card.transmit, fakeSetupPlan(card.adminPin), recordingHooks());
    await expect(error).rejects.toThrow(SETUP_MESSAGES.writeStep.adminPin.name);
    await expect(error).rejects.toThrow(
      `The user PIN is the new one and the admin PIN is the factory default ${DEFAULT_ADMIN_PIN}; no key was written.`,
    );
  });

  it('with the KDF already on, says only the user PIN changed when the new admin PIN fails', async () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    const card = fakeSetupCard({ failOn: CHANGE_PW3, kdfDo: encoded });
    const error = writeSetup(card.transmit, fakeSetupPlan(card.adminPin, { kdf }), recordingHooks());
    await expect(error).rejects.toThrow(
      'The user PIN is the new one and the admin PIN is unchanged; no key was written.',
    );
  });

  it('writes no key when the PIN policy cannot be set', async () => {
    const card = fakeSetupCard({ failOn: PUT_PW_STATUS });
    const error = writeSetup(card.transmit, fakeSetupPlan(card.adminPin), recordingHooks());
    await expect(error).rejects.toThrow(SETUP_MESSAGES.writeStep.pinOnce.name);
    expect(card.headers.at(-1)).toBe(PUT_PW_STATUS);
    expect(card.state.publicKey).toBeUndefined();
  });
});
