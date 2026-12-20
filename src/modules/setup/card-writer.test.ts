import { fakeNewPin } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { addressOf } from '#src/testing/address-of.ts';
import { parseKdfDo } from '#src/core/openpgp/card-data.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { checkSetup } from '#src/modules/setup/setup-check.ts';
import { writeSetup } from '#src/modules/setup/card-writer.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import type { FakeSetupCard } from '#src/testing/testing.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { computeFingerprint } from '#src/core/openpgp/fingerprint.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import type { KeySource, SetupPlan } from '#src/modules/setup/setup.types.ts';
import { MAX_KEY_WRITE_ATTEMPTS } from '#src/modules/setup/setup.constants.ts';
import { signalHoldLog, recordingHooks } from '#src/testing/recording-hooks.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN } from '#src/core/openpgp/openpgp.constants.ts';
import { seedKeysOf, fakeSetupPlan, fullSetupPlan, plannedPublicKeys } from '#src/testing/fake-setup-plan.ts';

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

/** The commands a full plan sends, in order. */
const FULL_PLAN_HEADERS: readonly string[] = [
  VERIFY_PW3,
  PUT_KDF,
  VERIFY_PW3,
  RESET_PW1,
  CHANGE_PW3,
  VERIFY_PW3,
  PUT_ATTRIBUTES,
  PUT_AUTH_ATTRIBUTES,
  IMPORT,
  IMPORT,
  PUT_FINGERPRINT,
  PUT_GENERATION_TIME,
  PUT_AUTH_FINGERPRINT,
  PUT_AUTH_GENERATION_TIME,
  PUT_UIF,
  PUT_AUTH_UIF,
  PUT_PW_STATUS,
];

/**
 * Writes a plan with every setting and PIN change on to a fresh fake setup card.
 *
 * @returns {Promise<{ card: FakeSetupCard; plan: SetupPlan }>} The card after the write, and the plan written.
 */
async function writeFullSetup(): Promise<{ card: FakeSetupCard; plan: SetupPlan }> {
  const card = fakeSetupCard();
  const plan = fullSetupPlan(card.adminPin);
  await writeSetup(card.transmit, plan, recordingHooks());
  return { card, plan };
}

describe('writeSetup', () => {
  it('writes a full plan in order, and the card then passes the check', async () => {
    const card = fakeSetupCard();
    const plan = fullSetupPlan(card.adminPin);
    const outcome = await writeSetup(card.transmit, plan, recordingHooks());
    expect(outcome).toStrictEqual({ publicKeys: plannedPublicKeys(plan), failedStep: undefined });
    expect(card.headers).toStrictEqual(FULL_PLAN_HEADERS);
    const { ethereum, bitcoin } = seedKeysOf(plan);
    const expected = { ethereum: addressOf(ethereum.publicKey), bitcoin: bitcoin.publicKey };
    await checkSetup(card.transmit, expected, plan.settings, 'seed');
  });

  it('names every step in the progress lines, and never shows a PIN', async () => {
    const card = fakeSetupCard();
    const plan = fullSetupPlan(card.adminPin);
    const hooks = recordingHooks();
    await writeSetup(card.transmit, plan, hooks);
    const steps = [
      SETUP_MESSAGES.writeStep.verifyAdminPin,
      SETUP_MESSAGES.writeStep.kdf,
      SETUP_MESSAGES.writeStep.verifyAdminPin,
      SETUP_MESSAGES.writeStep.userPin,
      SETUP_MESSAGES.writeStep.adminPin,
      SETUP_MESSAGES.writeStep.verifyNewAdminPin,
      SETUP_MESSAGES.writeStep.keyImport,
      SETUP_MESSAGES.writeStep.fingerprint,
      SETUP_MESSAGES.writeStep.generationTime,
      SETUP_MESSAGES.writeStep.authFingerprint,
      SETUP_MESSAGES.writeStep.authGenerationTime,
      SETUP_MESSAGES.writeStep.touch,
      SETUP_MESSAGES.writeStep.authTouch,
      SETUP_MESSAGES.writeStep.pinOnce,
    ];
    expect(hooks.lines).toStrictEqual(steps.map((step) => step.progress));
    for (const pin of [plan.pins.adminPin, plan.pins.newAdminPin, plan.pins.newUserPin]) {
      expect(hooks.lines.join('\n')).not.toContain(pin?.toString() ?? '');
    }
  });
});

describe('writeSetup values written', () => {
  it('writes the new PINs hashed with the new KDF', async () => {
    const { card, plan } = await writeFullSetup();
    const kdf = parseKdfDo(card.state.kdfDo);
    expect(kdf.kind).toBe('iterated-salted-s2k');
    expect(card.state.adminVerifier).toStrictEqual(
      derivePinVerifier(plan.pins.newAdminPin ?? Buffer.alloc(0), kdf, 'admin'),
    );
    expect(card.state.userVerifier).toStrictEqual(derivePinVerifier(plan.pins.newUserPin ?? Buffer.alloc(0), kdf));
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

  it('without KDF, sets the new PINs as they are', async () => {
    const card = fakeSetupCard();
    const newAdminPin = Buffer.from(fakeNewPin('admin'));
    const newUserPin = Buffer.from(fakeNewPin('user'));
    const plan = fakeSetupPlan(card.adminPin, { pins: { adminPin: card.adminPin, newAdminPin, newUserPin } });
    await writeSetup(card.transmit, plan, recordingHooks());
    expect(card.headers.slice(0, 4)).toStrictEqual([VERIFY_PW3, RESET_PW1, CHANGE_PW3, VERIFY_PW3]);
    expect(card.state.adminVerifier).toStrictEqual(newAdminPin);
    expect(card.state.userVerifier).toStrictEqual(newUserPin);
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
    const error = await writeSetup(card.transmit, fakeSetupPlan(card.adminPin), hooks).catch(
      (error_: unknown) => error_,
    );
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
    const error = await writeSetup(card.transmit, { ...plan, keySource }, recordingHooks()).catch(
      (error_: unknown) => error_,
    );
    expect(error).toHaveProperty('message', SETUP_MESSAGES.keyAbandoned.restore);
    expect(SETUP_MESSAGES.keyAbandoned.restore).not.toContain('Destroy');
    expect(card.state.publicKey).toBeUndefined();
  });
});

describe('writeSetup around the key import', () => {
  it('holds signals back from PUT C1 to the end of the import, and only there', async () => {
    const card = fakeSetupCard();
    const { hooks, transmit, events } = signalHoldLog(card.transmit);
    await writeSetup(transmit, fakeSetupPlan(card.adminPin), hooks);
    expect(events).toStrictEqual([
      VERIFY_PW3,
      'signals held',
      PUT_ATTRIBUTES,
      PUT_AUTH_ATTRIBUTES,
      IMPORT,
      IMPORT,
      'signals handled',
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
      PUT_AUTH_FINGERPRINT,
      PUT_AUTH_GENERATION_TIME,
    ]);
  });

  it.each([
    [PUT_FINGERPRINT, 'fingerprint'],
    [PUT_GENERATION_TIME, 'generationTime'],
    [PUT_AUTH_FINGERPRINT, 'authFingerprint'],
    [PUT_AUTH_GENERATION_TIME, 'authGenerationTime'],
    [PUT_UIF, 'touch'],
    [PUT_AUTH_UIF, 'authTouch'],
    [PUT_PW_STATUS, 'pinOnce'],
  ] as const)(
    'when %s fails after the import, reports "%s" and stops; the key stays on the card',
    async (header, step) => {
      const card = fakeSetupCard({ failOn: header });
      const plan = fullSetupPlan(card.adminPin);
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

describe('writeSetup PIN state after a failure', () => {
  it('stops before the key on a wrong admin PIN, and says the PINs are unchanged', async () => {
    const card = fakeSetupCard();
    const plan = fullSetupPlan(Buffer.from(fakeNewPin('admin')));
    const error = writeSetup(card.transmit, plan, recordingHooks());
    await expect(error).rejects.toThrow(SETUP_MESSAGES.writeStep.verifyAdminPin.name);
    await expect(error).rejects.toThrow(SETUP_MESSAGES.pinsUnchanged);
    expect(card.headers).toStrictEqual([VERIFY_PW3]);
  });

  it('says the PINs are the factory defaults when a step fails after the KDF write, before a new PIN is set', async () => {
    const card = fakeSetupCard({ failOn: RESET_PW1 });
    const error = writeSetup(card.transmit, fullSetupPlan(card.adminPin), recordingHooks());
    await expect(error).rejects.toThrow(SETUP_MESSAGES.writeStep.userPin.name);
    await expect(error).rejects.toThrow(SETUP_MESSAGES.pinsFactory);
    await expect(error).rejects.toThrow(`(user ${DEFAULT_USER_PIN}, admin ${DEFAULT_ADMIN_PIN})`);
    expect(card.headers).not.toContain(PUT_ATTRIBUTES);
  });

  it('says which PIN changed when the new admin PIN fails after the KDF write and the new user PIN', async () => {
    const card = fakeSetupCard({ failOn: CHANGE_PW3 });
    const error = writeSetup(card.transmit, fullSetupPlan(card.adminPin), recordingHooks());
    await expect(error).rejects.toThrow(SETUP_MESSAGES.writeStep.adminPin.name);
    await expect(error).rejects.toThrow(
      `The user PIN is the new one and the admin PIN is the factory default ${DEFAULT_ADMIN_PIN}; no key was written.`,
    );
  });

  it('without KDF, says only the user PIN changed when the new admin PIN fails', async () => {
    const card = fakeSetupCard({ failOn: CHANGE_PW3 });
    const pins = {
      adminPin: card.adminPin,
      newAdminPin: Buffer.from(fakeNewPin('admin')),
      newUserPin: Buffer.from(fakeNewPin('user')),
    };
    const error = writeSetup(card.transmit, fakeSetupPlan(card.adminPin, { pins }), recordingHooks());
    await expect(error).rejects.toThrow(
      'The user PIN is the new one and the admin PIN is unchanged; no key was written.',
    );
  });
});
