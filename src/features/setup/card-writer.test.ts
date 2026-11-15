import { faker } from '@faker-js/faker';
import { fakeNewPin } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { addressOf } from '#src/testing/address-of.ts';
import { expect, describe, test as it } from 'bun:test';
import { checkSetup } from '#src/features/setup/setup-check.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { parseKdfDo } from '#src/protocol/openpgp/card-data.ts';
import { writeSetup } from '#src/features/setup/card-writer.ts';
import { derivePinVerifier } from '#src/protocol/openpgp/kdf.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { computeFingerprint } from '#src/protocol/openpgp/fingerprint.ts';
import { InputCancelledError } from '#src/terminal/input-cancelled-error.ts';
import { signalHoldLog, recordingHooks } from '#src/testing/recording-hooks.ts';
import { seedKeyOf, fakeSetupPlan, fullSetupPlan } from '#src/testing/fake-setup-plan.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN } from '#src/protocol/openpgp/openpgp.constants.ts';
import {
  WRITE_STEP,
  PINS_FACTORY_NOTE,
  PINS_UNCHANGED_NOTE,
  KEY_ABANDONED_MESSAGE,
} from '#src/features/setup/setup.constants.ts';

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
}: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

describe('writeSetup', () => {
  it('writes a full plan in order, and the card then passes the check', async () => {
    const card = fakeSetupCard();
    const plan = fullSetupPlan(card.adminPin);
    const outcome = await writeSetup(card.transmit, plan, recordingHooks());
    expect(outcome).toEqual({ publicKey: seedKeyOf(plan).publicKey, failedStep: undefined });
    expect(card.headers).toEqual([
      VERIFY_PW3,
      PUT_KDF,
      VERIFY_PW3,
      RESET_PW1,
      CHANGE_PW3,
      VERIFY_PW3,
      PUT_ATTRIBUTES,
      IMPORT,
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
      PUT_UIF,
      PUT_PW_STATUS,
    ]);
    await checkSetup(card.transmit, addressOf(seedKeyOf(plan).publicKey), plan.settings, 'seed');
  });

  it('names every step in the progress lines, and never shows a PIN', async () => {
    const card = fakeSetupCard();
    const plan = fullSetupPlan(card.adminPin);
    const hooks = recordingHooks();
    await writeSetup(card.transmit, plan, hooks);
    const steps = [
      WRITE_STEP.verifyAdminPin,
      WRITE_STEP.kdf,
      WRITE_STEP.verifyAdminPin,
      WRITE_STEP.userPin,
      WRITE_STEP.adminPin,
      WRITE_STEP.verifyNewAdminPin,
      WRITE_STEP.keyImport,
      WRITE_STEP.fingerprint,
      WRITE_STEP.generationTime,
      WRITE_STEP.touch,
      WRITE_STEP.pinOnce,
    ];
    expect(hooks.lines).toEqual(steps.map((step) => step.progress));
    for (const pin of [plan.pins.adminPin, plan.pins.newAdminPin, plan.pins.newUserPin]) {
      expect(hooks.lines.join('\n')).not.toContain(pin?.toString() ?? '');
    }
  });
});

describe('writeSetup values written', () => {
  it('writes the new PINs hashed with the new KDF, and the fingerprint, time, touch and PIN policy', async () => {
    const card = fakeSetupCard();
    const plan = fullSetupPlan(card.adminPin);
    await writeSetup(card.transmit, plan, recordingHooks());
    const kdf = parseKdfDo(card.state.kdfDo);
    expect(kdf.kind).toBe('iterated-salted-s2k');
    expect(card.state.adminVerifier).toEqual(derivePinVerifier(plan.pins.newAdminPin ?? Buffer.alloc(0), kdf, 'admin'));
    expect(card.state.userVerifier).toEqual(derivePinVerifier(plan.pins.newUserPin ?? Buffer.alloc(0), kdf));
    expect(card.state.publicKey).toEqual(seedKeyOf(plan).publicKey);
    expect(card.state.fingerprint).toEqual(computeFingerprint(seedKeyOf(plan).publicKey, plan.createdAt));
    const time = Buffer.alloc(4);
    time.writeUInt32BE(plan.createdAt);
    expect(card.state.generationTime).toEqual(time);
    expect(card.state.uif).toEqual(hexBytes('02 20'));
    expect(card.state.pinValidity).toBe(0x00);
  });

  it('without KDF, sets the new PINs as they are', async () => {
    const card = fakeSetupCard();
    const newAdminPin = Buffer.from(fakeNewPin('admin'));
    const newUserPin = Buffer.from(fakeNewPin('user'));
    const plan = fakeSetupPlan(card.adminPin, { pins: { adminPin: card.adminPin, newAdminPin, newUserPin } });
    await writeSetup(card.transmit, plan, recordingHooks());
    expect(card.headers.slice(0, 4)).toEqual([VERIFY_PW3, RESET_PW1, CHANGE_PW3, VERIFY_PW3]);
    expect(card.state.adminVerifier).toEqual(newAdminPin);
    expect(card.state.userVerifier).toEqual(newUserPin);
  });

  it('with nothing chosen, writes only the key, its fingerprint and time (no touch policy, no PIN policy)', async () => {
    const card = fakeSetupCard();
    await writeSetup(card.transmit, fakeSetupPlan(card.adminPin), recordingHooks());
    expect(card.headers).toEqual([VERIFY_PW3, PUT_ATTRIBUTES, IMPORT, PUT_FINGERPRINT, PUT_GENERATION_TIME]);
    expect(card.state.uif).toEqual(hexBytes('00 20'));
  });

  it('refuses a creation time that does not fit in 32 bits before writing anything', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(card.adminPin, { createdAt: 2 ** 32 });
    await expect(writeSetup(card.transmit, plan, recordingHooks())).rejects.toThrow('Creation time');
    expect(card.headers).toEqual([]);
  });
});

describe('writeSetup key import', () => {
  it.each([PUT_ATTRIBUTES, IMPORT])('retries the key import after %s fails once, when asked to', async (header) => {
    const card = fakeSetupCard({ failOn: header, failTimes: 1 });
    const hooks = recordingHooks(true);
    const outcome = await writeSetup(card.transmit, fakeSetupPlan(card.adminPin), hooks);
    expect(outcome.failedStep).toBeUndefined();
    expect(hooks.retries).toHaveLength(1);
    expect(card.headers.filter((sent) => sent === IMPORT)).toHaveLength(header === IMPORT ? 2 : 1);
    expect(card.state.publicKey).toBeDefined();
  });

  it('gives up when the retry is declined: nothing more is written', async () => {
    const card = fakeSetupCard({ failOn: IMPORT });
    const hooks = recordingHooks(false);
    await expect(writeSetup(card.transmit, fakeSetupPlan(card.adminPin), hooks)).rejects.toThrow(
      KEY_ABANDONED_MESSAGE.seed,
    );
    expect(card.headers.at(-1)).toBe(IMPORT);
    expect(card.state.publicKey).toBeUndefined();
  });

  it('gives up when the retry question is cancelled, keeping the cancellation as the cause', async () => {
    const card = fakeSetupCard({ failOn: IMPORT });
    const cancelled = new InputCancelledError(faker.lorem.sentence());
    const hooks = { ...recordingHooks(), askRetry: () => Promise.reject(cancelled) };
    const error = await writeSetup(card.transmit, fakeSetupPlan(card.adminPin), hooks).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(Error);
    expect(error).toHaveProperty('message', KEY_ABANDONED_MESSAGE.seed);
    expect(error).toHaveProperty('cause', cancelled);
    expect(card.headers.at(-1)).toBe(IMPORT);
  });

  it('asks again as often as the import keeps failing', async () => {
    const failTimes = faker.number.int({ min: 2, max: 5 });
    const card = fakeSetupCard({ failOn: IMPORT, failTimes });
    const hooks = recordingHooks(true);
    await writeSetup(card.transmit, fakeSetupPlan(card.adminPin), hooks);
    expect(hooks.retries).toHaveLength(failTimes);
  });
});

describe('writeSetup around the key import', () => {
  it('holds signals back from PUT C1 to the end of the import, and only there', async () => {
    const card = fakeSetupCard();
    const { hooks, transmit, events } = signalHoldLog(card.transmit);
    await writeSetup(transmit, fakeSetupPlan(card.adminPin), hooks);
    expect(events).toEqual([
      VERIFY_PW3,
      'signals held',
      PUT_ATTRIBUTES,
      IMPORT,
      'signals handled',
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
    ]);
  });

  it.each([
    [PUT_FINGERPRINT, 'fingerprint'],
    [PUT_GENERATION_TIME, 'generation time'],
    [PUT_UIF, 'touch policy'],
    [PUT_PW_STATUS, 'PIN once'],
  ] as const)(
    'when %s fails after the import, reports "%s" and stops; the key stays on the card',
    async (header, name) => {
      const card = fakeSetupCard({ failOn: header });
      const plan = fullSetupPlan(card.adminPin);
      const hooks = recordingHooks();
      const outcome = await writeSetup(card.transmit, plan, hooks);
      expect(outcome).toEqual({ publicKey: seedKeyOf(plan).publicKey, failedStep: name });
      expect(card.headers.at(-1)).toBe(header);
      expect(card.state.publicKey).toEqual(seedKeyOf(plan).publicKey);
      expect(hooks.lines.at(-1)).toContain(name);
    },
  );
});

describe('writeSetup PIN state after a failure', () => {
  it('stops before the key on a wrong admin PIN, and says the PINs are unchanged', async () => {
    const card = fakeSetupCard();
    const plan = fullSetupPlan(Buffer.from(fakeNewPin('admin')));
    const error = writeSetup(card.transmit, plan, recordingHooks());
    await expect(error).rejects.toThrow(WRITE_STEP.verifyAdminPin.name);
    await expect(error).rejects.toThrow(PINS_UNCHANGED_NOTE);
    expect(card.headers).toEqual([VERIFY_PW3]);
  });

  it('says the PINs are the factory defaults when a step fails after the KDF write, before a new PIN is set', async () => {
    const card = fakeSetupCard({ failOn: RESET_PW1 });
    const error = writeSetup(card.transmit, fullSetupPlan(card.adminPin), recordingHooks());
    await expect(error).rejects.toThrow(WRITE_STEP.userPin.name);
    await expect(error).rejects.toThrow(PINS_FACTORY_NOTE);
    await expect(error).rejects.toThrow(`(user ${DEFAULT_USER_PIN}, admin ${DEFAULT_ADMIN_PIN})`);
    expect(card.headers).not.toContain(PUT_ATTRIBUTES);
  });

  it('says which PIN changed when the new admin PIN fails after the KDF write and the new user PIN', async () => {
    const card = fakeSetupCard({ failOn: CHANGE_PW3 });
    const error = writeSetup(card.transmit, fullSetupPlan(card.adminPin), recordingHooks());
    await expect(error).rejects.toThrow(WRITE_STEP.adminPin.name);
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
