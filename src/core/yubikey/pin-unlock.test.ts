import { faker } from '@faker-js/faker';
import { fakePin } from '#src/testing/faker.ts';
import { asError } from '#src/testing/as-error.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { verifiesOf } from '#src/testing/verifies-of.ts';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { openFakeCard } from '#src/testing/open-fake-card.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { unlockWithPin } from '#src/core/yubikey/pin-unlock.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { confirmPinTries } from '#src/core/yubikey/pin-tries.ts';
import { readSlotIdentity } from '#src/core/card/card-identity.ts';
import { runPrompt, withAllocations } from '#src/testing/prompt-run.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import { VERIFY_81, VERIFY_82 } from '#src/testing/testing.constants.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { PinUse, PinTriesText } from '#src/core/yubikey/yubikey.types.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';

const lastTryPrompt =
  'Only 1 PIN try left: a wrong PIN blocks the PIN. Type "yes" to enter the PIN (anything else aborts): ';

/** What the check shows for the user PIN of a card whose admin PIN has tries left. */
const userPinText: PinTriesText = {
  label: YUBIKEY_MESSAGES.pinTriesLabel,
  lastTryPrompt: YUBIKEY_MESSAGES.lastPinTryPrompt,
  blockedMessage: CARD_MESSAGES.pinBlocked,
};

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
    confirmPinTries(userPinText, triesLeft, io),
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
      'The user PIN is blocked; unblock it with the admin PIN: run ykwallet config unblock-pin',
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
 * Unlocks a fake card with what the user types.
 *
 * @param {FakeCard} card - The card.
 * @param {PinUse} use - What the PIN unlocks.
 * @param {readonly string[]} keys - What the user types, in order.
 *
 * @returns {Promise<{ outcome: unknown; screen: string }>} `unlocked` or the error, and everything shown.
 */
async function unlock(
  card: FakeCard,
  use: PinUse,
  keys: readonly string[],
): Promise<{ outcome: unknown; screen: string }> {
  const session = await openFakeCard(card, readSlotIdentity);
  const { settled, screen } = await runPrompt(keys, (io) => unlockWithPin(session, use, io));
  await session.close();
  return { outcome: settled.status === 'fulfilled' ? 'unlocked' : settled.reason, screen };
}

describe('unlockWithPin', () => {
  it.each<[PinUse, string[]]>([
    ['other', [VERIFY_82]],
    ['both', [VERIFY_81, VERIFY_82]],
  ])('for %p, asks once and verifies the modes %j', async (use, modes) => {
    const card = fakeCard();
    const pin = fakePin();

    const { outcome, screen } = await unlock(card, use, [`${pin}\r`]);

    expect(outcome).toBe('unlocked');
    expect(screen.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(2);
    expect(verifiesOf(card)).toStrictEqual(modes);
    const verifier = derivePinVerifier(Buffer.from(pin), card.kdf);
    expect(card.verifiedPins).toStrictEqual(modes.map(() => verifier));
  });

  it('spends one try, not two, on a wrong PIN for both modes', async () => {
    const card = fakeCard({ wrongPins: 1 });

    const { outcome, screen } = await unlock(card, 'both', [`${fakePin()}\r`, `${fakePin()}\r`]);

    expect(outcome).toBe('unlocked');
    expect(verifiesOf(card)).toStrictEqual([VERIFY_81, VERIFY_81, VERIFY_82]);
    expect(screen).toContain(`${EMOJI.unavailable} ${YUBIKEY_MESSAGES.wrongPin}\n${EMOJI.tries} PIN tries left: 2\n`);
  });

  it.each<PinUse>(['other', 'both'])('leaves no copy of the PIN in memory for %p', async (use) => {
    const pin = fakePin();

    const { buffers } = await withAllocations(() => unlock(fakeCard(), use, [`${pin}\r`]));

    expect(buffers.some((buffer) => buffer.includes(Buffer.from(pin, 'utf8')))).toBe(false);
  });

  it('refuses a card whose PIN hashing is off, without asking for the PIN', async () => {
    const card = fakeCard({ kdfDo: hexBytes('81 01 00') });

    const { outcome, screen } = await unlock(card, 'other', [`${fakePin()}\r`]);

    expect(asError(outcome).message).toBe(CARD_MESSAGES.kdfOff);
    expect(screen).toBe('');
    expect(card.verifiedPins).toStrictEqual([]);
  });
});

describe('unlockWithPin on a card whose user PIN is blocked', () => {
  it.each([
    [
      'names the wipe when the admin PIN is blocked too',
      { pwStatus: '00 7F 7F 7F 00 00 00' },
      CARD_MESSAGES.bothPinsBlocked,
    ],
    [
      'names gpg when PIN hashing is off',
      { pwStatus: '00 7F 7F 7F 00 00 03', kdfDo: hexBytes('81 01 00') },
      CARD_MESSAGES.pinBlockedKdfOff,
    ],
  ])('%s, without asking for the PIN', async (_name, options, message) => {
    const card = fakeCard(options);

    const { outcome } = await unlock(card, 'other', []);

    expect(asError(outcome).message).toBe(message);
    expect(card.verifiedPins).toStrictEqual([]);
  });
});

describe('unlockWithPin on a card whose admin PIN is blocked', () => {
  it('names the wipe, not the PIN hashing setup, when PIN hashing is off', async () => {
    const card = fakeCard({ adminPinTries: 0, kdfDo: hexBytes('81 01 00') });

    const { outcome } = await unlock(card, 'other', []);

    expect(asError(outcome).message).toBe(CARD_MESSAGES.adminPinBlocked);
  });

  it('says before the last user PIN try that a wrong PIN is final', async () => {
    const card = fakeCard({ pwStatus: '00 7F 7F 7F 01 00 00' });

    const { outcome, screen } = await unlock(card, 'other', ['yes\r', `${fakePin()}\r`]);

    expect(outcome).toBe('unlocked');
    expect(screen).toContain(visiblePrompt(YUBIKEY_MESSAGES.finalPinTryPrompt));
  });
});

describe('unlockWithPin after a refused PIN', () => {
  it('asks yes before the third PIN after two wrong ones', async () => {
    const card = fakeCard({ wrongPins: 2 });

    const { outcome, screen } = await unlock(card, 'other', [
      `${fakePin()}\r`,
      `${fakePin()}\r`,
      'yes\r',
      `${fakePin()}\r`,
    ]);

    expect(outcome).toBe('unlocked');
    expect(screen).toContain(visiblePrompt(lastTryPrompt));
    expect(card.verifiedPins).toHaveLength(3);
  });

  it('stops after three wrong PINs, saying how to unblock the PIN', async () => {
    const card = fakeCard({ wrongPins: 3 });

    const { outcome } = await unlock(card, 'both', [`${fakePin()}\r`, `${fakePin()}\r`, 'yes\r', `${fakePin()}\r`]);

    expect(asError(outcome).message).toBe(CARD_MESSAGES.pinBlocked);
    expect(card.verifiedPins).toHaveLength(3);
  });

  it('asks again for a PIN of the wrong length, spending no try', async () => {
    const card = fakeCard();
    const short = faker.string.numeric({ length: { min: 1, max: 5 } });

    const { outcome, screen } = await unlock(card, 'other', [`${short}\r`, `${fakePin()}\r`]);

    expect(outcome).toBe('unlocked');
    expect(screen).toContain(`${EMOJI.unavailable} ${OPENPGP_MESSAGES.pinLength}\n`);
    expect(card.verifiedPins).toHaveLength(1);
  });
});
