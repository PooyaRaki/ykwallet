import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { runPrompt } from '#src/testing/prompt-run.ts';
import { fakePin, fakeBytes } from '#src/testing/faker.ts';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readBitcoinIdentity } from '#src/core/card/card-identity.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { confirmPinTries, signDigestsWithPin } from '#src/core/yubikey/pin-signing.ts';

const lastTryPrompt =
  'Only 1 PIN try left: a wrong PIN blocks the PIN. Type "yes" to enter the PIN (anything else aborts): ';

/**
 * Runs the PIN tries check with a scripted answer.
 *
 * @param {number} triesLeft - PIN tries the card reports.
 * @param {string} [answer] - What the user types at the last-try prompt.
 *
 * @returns {Promise<{ outcome: unknown; screen: string }>} `proceed` or the error, and everything shown.
 */
async function check(triesLeft: number, answer?: string): Promise<{ outcome: unknown; screen: string }> {
  const { settled, screen } = await runPrompt(answer === undefined ? [] : [answer], (io) =>
    confirmPinTries(triesLeft, io),
  );
  return { outcome: settled.status === 'fulfilled' ? 'proceed' : settled.reason, screen };
}

describe('confirmPinTries', () => {
  it.each([2, 3, 15])('prints the %d tries left and proceeds without asking', async (triesLeft) => {
    const { outcome, screen } = await check(triesLeft);
    expect(outcome).toBe('proceed');
    expect(screen).toBe(`${EMOJI.tries} PIN tries left: ${triesLeft}\n`);
  });

  it('refuses a blocked PIN (0 tries left) without prompting', async () => {
    const { outcome, screen } = await check(0);
    expect(asError(outcome).message).toBe(
      'The user PIN is blocked; unblock it with the admin PIN: gpg --card-edit, then admin, passwd and option 2',
    );
    expect(screen).toBe(`${EMOJI.tries} PIN tries left: 0\n`);
  });

  it('asks for "yes" when only one try is left, and proceeds on it', async () => {
    const { outcome, screen } = await check(1, 'yes\r');
    expect(outcome).toBe('proceed');
    expect(screen).toBe(`${EMOJI.tries} PIN tries left: 1\n${visiblePrompt(lastTryPrompt)}yes\n`);
  });

  it.each(['y', 'ye', ''])('aborts on %p when only one try is left', async (answer) => {
    const { outcome } = await check(1, `${answer}\r`);
    expect(asError(outcome).message).toBe('PIN entry aborted by user');
  });

  const pin = fakePin();
  it.each([
    [pin, '*'.repeat(pin.length)],
    ['YES', '***'],
    ['no', '**'],
  ])('masks and rejects %p (not a prefix of "yes")', async (typed, echo) => {
    const { outcome, screen } = await check(1, `${typed}\r`);
    expect(asError(outcome).message).toBe('Invalid Last PIN try confirmation: not an accepted answer');
    expect(screen).toEndWith(`${visiblePrompt(lastTryPrompt)}${echo}\n`);
  });

  it('cancels on Ctrl+C at the extra prompt', async () => {
    const { outcome } = await check(1, '\u0003');
    expect(outcome).toBeInstanceOf(InputCancelledError);
  });
});

/**
 * Signs digests with a fake card's Bitcoin key, typing the PIN (and `yes` first when asked).
 *
 * @param {FakeCard} card - The card that signs.
 * @param {number} count - How many random digests to sign.
 * @param {readonly string[]} keys - What the user types, in order.
 *
 * @returns {Promise<{ outcome: unknown; screen: string }>} The signatures or the error, and everything shown.
 */
async function signDigests(
  card: FakeCard,
  count: number,
  keys: readonly string[],
): Promise<{ outcome: unknown; screen: string }> {
  const identity = await readBitcoinIdentity(card.transmit);
  const digests = faker.helpers.multiple(() => fakeBytes(32), { count });
  const { settled, screen } = await runPrompt(keys, (io) =>
    signDigestsWithPin({ transmit: card.transmit, identity, digests, io }),
  );
  return { outcome: settled.status === 'fulfilled' ? settled.value : settled.reason, screen };
}

describe('signDigestsWithPin', () => {
  it('refuses a card whose PIN hashing is off, without asking for the PIN', async () => {
    const card = fakeCard({ kdfDo: hexBytes('81 01 00') });
    const { outcome, screen } = await signDigests(card, 1, [`${fakePin()}\r`]);
    expect(asError(outcome).message).toBe(CARD_MESSAGES.kdfOff);
    expect(screen).toBe('');
    expect(card.verifiedPins).toStrictEqual([]);
  });

  it('shows touch n of N for each digest', async () => {
    const { outcome, screen } = await signDigests(fakeCard(), 3, [`${fakePin()}\r`]);

    expect(outcome).toHaveLength(3);
    for (const index of [1, 2, 3]) {
      expect(screen).toContain(YUBIKEY_MESSAGES.touchRequestOf(index, 3));
    }
  });

  it('shows the plain touch request for a single digest', async () => {
    const { screen } = await signDigests(fakeCard(), 1, [`${fakePin()}\r`]);

    expect(screen).toContain(YUBIKEY_MESSAGES.touchRequest);
    expect(screen).not.toContain(YUBIKEY_MESSAGES.touchRequestOf(1, 1));
  });

  it('asks yes on the last PIN try before signing digests', async () => {
    const card = fakeCard({ pwStatus: '00 7F 7F 7F 01 00 03' });

    const { outcome, screen } = await signDigests(card, 2, ['yes\r', `${fakePin()}\r`]);

    expect(outcome).toHaveLength(2);
    expect(screen).toContain(visiblePrompt(lastTryPrompt));
    expect(screen.indexOf(visiblePrompt(lastTryPrompt))).toBeLessThan(
      screen.indexOf(YUBIKEY_MESSAGES.touchRequestOf(1, 2)),
    );
  });

  it('sends the PIN hashed, never as typed', async () => {
    const card = fakeCard();
    const pin = fakePin();

    await signDigests(card, 1, [`${pin}\r`]);

    expect(card.verifiedPins).toStrictEqual([derivePinVerifier(Buffer.from(pin), card.kdf)]);
  });

  it('verifies the PIN in mode 82, once', async () => {
    const card = fakeCard();

    await signDigests(card, faker.number.int({ min: 2, max: 4 }), [`${fakePin()}\r`]);

    expect(card.headers.filter((header) => header === '00200082')).toHaveLength(1);
    expect(card.headers).not.toContain('00200081');
  });
});

describe('signDigestsWithPin after a refused PIN', () => {
  it('asks again after a wrong PIN, with the tries the card reports, then signs', async () => {
    const card = fakeCard({ wrongPins: 1 });

    const { outcome, screen } = await signDigests(card, 1, [`${fakePin()}\r`, `${fakePin()}\r`]);

    expect(outcome).toHaveLength(1);
    expect(screen).toContain(`${EMOJI.unavailable} ${YUBIKEY_MESSAGES.wrongPin}\n${EMOJI.tries} PIN tries left: 2\n`);
  });

  it('asks yes before the third PIN after two wrong ones', async () => {
    const card = fakeCard({ wrongPins: 2 });
    const typed = [`${fakePin()}\r`, `${fakePin()}\r`, 'yes\r', `${fakePin()}\r`];

    const { outcome, screen } = await signDigests(card, 1, typed);

    expect(outcome).toHaveLength(1);
    expect(screen).toContain(visiblePrompt(lastTryPrompt));
    expect(card.verifiedPins).toHaveLength(3);
  });

  it('stops after three wrong PINs, saying how to unblock the PIN, and signs nothing', async () => {
    const card = fakeCard({ wrongPins: 3 });
    const typed = [`${fakePin()}\r`, `${fakePin()}\r`, 'yes\r', `${fakePin()}\r`];

    const { outcome } = await signDigests(card, 1, typed);

    expect(asError(outcome).message).toBe(CARD_MESSAGES.pinBlocked);
    expect(card.verifiedPins).toHaveLength(3);
    expect(card.headers).not.toContain('00880000');
  });

  it('asks again for a PIN of the wrong length, spending no try', async () => {
    const card = fakeCard();
    const short = faker.string.numeric({ length: { min: 1, max: 5 } });

    const { outcome, screen } = await signDigests(card, 1, [`${short}\r`, `${fakePin()}\r`]);

    expect(outcome).toHaveLength(1);
    expect(screen).toContain(`${EMOJI.unavailable} ${OPENPGP_MESSAGES.pinLength}\n`);
    expect(card.verifiedPins).toHaveLength(1);
  });
});
