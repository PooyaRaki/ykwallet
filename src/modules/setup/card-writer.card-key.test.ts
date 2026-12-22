import { expect, describe, test as it } from 'vitest';
import { writeHeaders } from '#src/testing/setup-run.ts';
import { writeSetup } from '#src/modules/setup/card-writer.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { fakeSetupPlan } from '#src/testing/fake-setup-plan.ts';
import type { SetupPlan } from '#src/modules/setup/setup.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { computeFingerprint } from '#src/core/openpgp/fingerprint.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { MAX_KEY_WRITE_ATTEMPTS } from '#src/modules/setup/setup.constants.ts';
import { signalHoldLog, recordingHooks } from '#src/testing/recording-hooks.ts';

const {
  PUT_UIF,
  GENERATE,
  PUT_AUTH_UIF,
  PUT_ATTRIBUTES,
  PUT_FINGERPRINT,
  PUT_AUTH_ATTRIBUTES,
  PUT_GENERATION_TIME,
  PUT_AUTH_FINGERPRINT,
  PUT_AUTH_GENERATION_TIME,
}: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

/**
 * A plan for a card without KDF that generates the key on the card.
 *
 * @param {Buffer} adminPin - The admin PIN on the card.
 *
 * @returns {SetupPlan} The plan.
 */
function cardPlan(adminPin: Buffer): SetupPlan {
  return fakeSetupPlan(adminPin, { keySource: { origin: 'card' } });
}

describe('writeSetup with a key generated on the card', () => {
  it('generates both keys on the card, after both attributes', async () => {
    const card = fakeSetupCard();
    const plan = cardPlan(card.adminPin);
    const hooks = recordingHooks();
    const outcome = await writeSetup(card.transmit, plan, hooks);
    expect(writeHeaders(card.headers).slice(7)).toStrictEqual([
      PUT_ATTRIBUTES,
      PUT_AUTH_ATTRIBUTES,
      GENERATE,
      GENERATE,
      PUT_UIF,
      PUT_AUTH_UIF,
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
      PUT_AUTH_FINGERPRINT,
      PUT_AUTH_GENERATION_TIME,
    ]);
    expect(hooks.lines).toContain(SETUP_MESSAGES.writeStep.keyGeneration.progress);
    expect(hooks.lines).not.toContain(SETUP_MESSAGES.writeStep.keyImport.progress);
    expect(outcome.failedStep).toBeUndefined();
  });

  it('returns two different generated keys and writes their fingerprints', async () => {
    const card = fakeSetupCard();
    const plan = cardPlan(card.adminPin);
    const outcome = await writeSetup(card.transmit, plan, recordingHooks());
    const signature = card.state.publicKey ?? Buffer.alloc(0);
    const authentication = card.state.authPublicKey ?? Buffer.alloc(0);
    expect(signature.equals(authentication)).toBe(false);
    expect(outcome.publicKeys).toStrictEqual({ signature, authentication });
    expect(card.state.fingerprint).toStrictEqual(computeFingerprint(signature, plan.createdAt));
    expect(card.state.authFingerprint).toStrictEqual(computeFingerprint(authentication, plan.createdAt));
  });

  it('tries a failed generation again, without asking', async () => {
    const card = fakeSetupCard({ failOn: GENERATE, failTimes: 1 });
    const hooks = recordingHooks();
    const outcome = await writeSetup(card.transmit, cardPlan(card.adminPin), hooks);
    expect(outcome.publicKeys.signature).toStrictEqual(card.state.publicKey ?? Buffer.alloc(0));
    expect(hooks.lines.filter((line) => line === SETUP_MESSAGES.writeStep.keyGeneration.progress)).toHaveLength(2);
  });

  it('gives up after 3 failed attempts, saying the generation did not finish', async () => {
    const card = fakeSetupCard({ failOn: GENERATE });
    const error = writeSetup(card.transmit, cardPlan(card.adminPin), recordingHooks());
    await expect(error).rejects.toThrow(SETUP_MESSAGES.keyAbandoned.card);
    expect(card.headers.filter((sent) => sent === GENERATE)).toHaveLength(MAX_KEY_WRITE_ATTEMPTS);
    expect(card.headers.at(-1)).toBe(GENERATE);
    expect(card.state.publicKey).toBeUndefined();
  });
});

describe('writeSetup with a key generated on the card, around the generation', () => {
  it('holds signals back from PUT C1 until both generated keys require a touch', async () => {
    const card = fakeSetupCard();
    const { hooks, transmit, events } = signalHoldLog(card.transmit);
    await writeSetup(transmit, cardPlan(card.adminPin), hooks);
    expect(writeHeaders(events).slice(7, 15)).toStrictEqual([
      'signals held',
      PUT_ATTRIBUTES,
      PUT_AUTH_ATTRIBUTES,
      GENERATE,
      GENERATE,
      PUT_UIF,
      PUT_AUTH_UIF,
      'signals handled',
    ]);
  });

  it('refuses a creation time that does not fit in 32 bits before writing anything', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(card.adminPin, { keySource: { origin: 'card' }, createdAt: -1 });
    await expect(writeSetup(card.transmit, plan, recordingHooks())).rejects.toThrow('Creation time');
    expect(card.headers).toStrictEqual([]);
  });
});
