import { expect, describe, test as it } from 'vitest';
import { writeHeaders } from '#src/testing/setup-run.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { recordingHooks } from '#src/testing/recording-hooks.ts';
import type { FakeSetupCard } from '#src/testing/testing.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { TOUCH_FIXED_UIF } from '#src/modules/setup/setup.constants.ts';
import { fixTouchPolicies } from '#src/modules/setup/touch-protection.ts';

const { PUT_UIF, PUT_AUTH_UIF }: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

/**
 * A fake setup card whose admin PIN is already verified, with the touch policies given.
 *
 * @param {Buffer} [uif] - UIF of the signature key; off by default.
 * @param {Buffer} [authUif] - UIF of the authentication key; off by default.
 *
 * @returns {FakeSetupCard} The card.
 */
function verifiedCard(uif?: Buffer, authUif?: Buffer): FakeSetupCard {
  const card = fakeSetupCard({ ...(uif && { uif }), ...(authUif && { authUif }) });
  card.state.adminVerified = true;
  return card;
}

describe('fixTouchPolicies', () => {
  it.each([
    ['both keys', undefined, undefined, [PUT_UIF, PUT_AUTH_UIF]],
    ['only the Bitcoin key', TOUCH_FIXED_UIF, undefined, [PUT_AUTH_UIF]],
    ['only the Ethereum key', undefined, TOUCH_FIXED_UIF, [PUT_UIF]],
    ['no key when both are fixed, which the card would refuse', TOUCH_FIXED_UIF, TOUCH_FIXED_UIF, []],
  ])('writes the policy of %s', async (_name, uif, authUif, headers) => {
    const card = verifiedCard(uif, authUif);
    await fixTouchPolicies(card.transmit, recordingHooks().progress);
    expect(writeHeaders(card.headers)).toStrictEqual(headers);
    expect(card.state.uif).toStrictEqual(TOUCH_FIXED_UIF);
    expect(card.state.authUif).toStrictEqual(TOUCH_FIXED_UIF);
  });

  it('fails when the card refuses the write', async () => {
    const card = fakeSetupCard({ failOn: PUT_AUTH_UIF });
    card.state.adminVerified = true;
    await expect(fixTouchPolicies(card.transmit, recordingHooks().progress)).rejects.toThrow(
      SETUP_MESSAGES.writeStep.authTouch.name,
    );
  });
});
