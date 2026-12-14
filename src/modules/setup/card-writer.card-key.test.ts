import { expect, describe, test as it } from 'vitest';
import { writeSetup } from '#src/modules/setup/card-writer.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { fakeSetupPlan } from '#src/testing/fake-setup-plan.ts';
import type { SetupPlan } from '#src/modules/setup/setup.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { computeFingerprint } from '#src/core/openpgp/fingerprint.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { MAX_KEY_WRITE_ATTEMPTS } from '#src/modules/setup/setup.constants.ts';
import { signalHoldLog, recordingHooks } from '#src/testing/recording-hooks.ts';

const { VERIFY_PW3, PUT_ATTRIBUTES, GENERATE, PUT_FINGERPRINT, PUT_GENERATION_TIME }: typeof SETUP_WRITE_HEADER =
  SETUP_WRITE_HEADER;

/**
 * A plan for a card without KDF that generates the key on the card and switches nothing on.
 *
 * @param {Buffer} adminPin - The admin PIN on the card.
 *
 * @returns {SetupPlan} The plan.
 */
function cardPlan(adminPin: Buffer): SetupPlan {
  return fakeSetupPlan(adminPin, { keySource: { origin: 'card' } });
}

describe('writeSetup with a key generated on the card', () => {
  it('generates the key, returns its public key and writes its fingerprint', async () => {
    const card = fakeSetupCard();
    const plan = cardPlan(card.adminPin);
    const hooks = recordingHooks();
    const outcome = await writeSetup(card.transmit, plan, hooks);
    expect(card.headers).toStrictEqual([VERIFY_PW3, PUT_ATTRIBUTES, GENERATE, PUT_FINGERPRINT, PUT_GENERATION_TIME]);
    expect(outcome).toStrictEqual({ publicKey: card.state.publicKey ?? Buffer.alloc(0), failedStep: undefined });
    expect(card.state.fingerprint).toStrictEqual(computeFingerprint(outcome.publicKey, plan.createdAt));
    expect(hooks.lines).toContain(SETUP_MESSAGES.writeStep.keyGeneration.progress);
    expect(hooks.lines).not.toContain(SETUP_MESSAGES.writeStep.keyImport.progress);
  });

  it('tries a failed generation again, without asking', async () => {
    const card = fakeSetupCard({ failOn: GENERATE, failTimes: 1 });
    const hooks = recordingHooks();
    const outcome = await writeSetup(card.transmit, cardPlan(card.adminPin), hooks);
    expect(outcome.publicKey).toStrictEqual(card.state.publicKey ?? Buffer.alloc(0));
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

  it('holds signals back from PUT C1 to the end of the generation', async () => {
    const card = fakeSetupCard();
    const { hooks, transmit, events } = signalHoldLog(card.transmit);
    await writeSetup(transmit, cardPlan(card.adminPin), hooks);
    expect(events.slice(1, 5)).toStrictEqual(['signals held', PUT_ATTRIBUTES, GENERATE, 'signals handled']);
  });

  it('refuses a creation time that does not fit in 32 bits before writing anything', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(card.adminPin, { keySource: { origin: 'card' }, createdAt: -1 });
    await expect(writeSetup(card.transmit, plan, recordingHooks())).rejects.toThrow('Creation time');
    expect(card.headers).toStrictEqual([]);
  });
});
