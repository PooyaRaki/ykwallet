import { fakeBytes } from '#src/testing/faker.ts';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { writeSetup } from '#src/modules/setup/card-writer.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { fakeSetupPlan } from '#src/testing/fake-setup-plan.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import { recordingHooks } from '#src/testing/recording-hooks.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';

const { PUT_KDF, RESET_PW1, CHANGE_PW3, VERIFY_PW3, PUT_RESETTING_CODE }: typeof SETUP_WRITE_HEADER =
  SETUP_WRITE_HEADER;
const { pinState, pinsChanged, pinsFactory, pinsUnchanged, pinsUncertain, oldResettingCode }: typeof SETUP_MESSAGES =
  SETUP_MESSAGES;

/**
 * A card that runs a command but is unplugged before it answers.
 *
 * @param {Transmit} transmit - The card.
 * @param {string} header - The command whose answer is lost.
 *
 * @returns {Transmit} The card, losing that answer.
 */
function losingAnswer(transmit: Transmit, header: string): Transmit {
  return async (apdu: Buffer): Promise<Buffer> => {
    const answer = await transmit(apdu);
    if (apdu.subarray(0, 4).toString('hex').toUpperCase() === header) {
      throw new Error('SCARD_W_REMOVED_CARD');
    }
    return answer;
  };
}

describe('writeSetup when the card is unplugged during a PIN step', () => {
  it('names the old and the factory PINs at the KDF write', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(card.adminPin);
    const failure = await resultOrError(writeSetup(losingAnswer(card.transmit, PUT_KDF), plan, recordingHooks()));
    const state = pinsUncertain(pinsUnchanged, pinsFactory);
    expect(failure).toHaveProperty('message', expect.stringContaining(state));
  });

  it('names the old and the new user PIN', async () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    const card = fakeSetupCard({ kdfDo: encoded });
    const plan = fakeSetupPlan(card.adminPin, { kdf });
    const failure = await resultOrError(writeSetup(losingAnswer(card.transmit, RESET_PW1), plan, recordingHooks()));
    const state = pinsUncertain(pinsUnchanged, pinsChanged(pinState.user.new, pinState.admin.unchanged));
    expect(failure).toHaveProperty('message', expect.stringContaining(state));
  });

  it('names the factory and the new admin PIN', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(card.adminPin);
    const failure = await resultOrError(writeSetup(losingAnswer(card.transmit, CHANGE_PW3), plan, recordingHooks()));
    const state = pinsUncertain(
      pinsChanged(pinState.user.new, pinState.admin.factory),
      pinsChanged(pinState.user.new, pinState.admin.new),
    );
    expect(failure).toHaveProperty('message', expect.stringContaining(state));
  });

  it('says the old Resetting Code works only if the step failed', async () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    const card = fakeSetupCard({ kdfDo: encoded, resettingCode: fakeBytes(32) });
    const plan = fakeSetupPlan(card.adminPin, { kdf, hasResettingCode: true });
    const transmit = losingAnswer(card.transmit, PUT_RESETTING_CODE);
    const failure = await resultOrError(writeSetup(transmit, plan, recordingHooks()));
    const newPins = pinsChanged(pinState.user.new, pinState.admin.new);
    const state = pinsUncertain(`${newPins} ${oldResettingCode}`, newPins);
    expect(asError(failure).message).toEndWith(state);
  });

  it('names one state when the step changes no PIN', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(card.adminPin);
    const failure = await resultOrError(writeSetup(losingAnswer(card.transmit, VERIFY_PW3), plan, recordingHooks()));
    expect(failure).toHaveProperty('message', expect.stringContaining(`SCARD_W_REMOVED_CARD. ${pinsUnchanged}`));
  });
});
