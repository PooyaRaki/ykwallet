import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { addressOf } from '#src/testing/address-of.ts';
import { readCardInfo } from '#src/core/card/card-info.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { ApduStatusError } from '#src/core/apdu/apdu-response.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { readCheckedAdminPin } from '#src/modules/setup/admin-pin-entry.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { fakeNewPin, fakePublicKey, fakePassphrase } from '#src/testing/faker.ts';
import { answerInstead, blockingOnWrongAdminPin } from '#src/testing/fake-transmits.ts';
import { failureOf, runPrompt, successOf, areAllZeroed, withAllocations } from '#src/testing/prompt-run.ts';

/**
 * A random admin PIN of a valid length that is not the card's.
 *
 * @param {Buffer} adminPin - The card's admin PIN.
 *
 * @returns {string} Another admin PIN.
 */
function wrongAdminPin(adminPin: Buffer): string {
  const pin = fakeNewPin('admin');
  return pin === adminPin.toString() ? wrongAdminPin(adminPin) : pin;
}

describe('readCheckedAdminPin', () => {
  it('returns the PIN when the card accepts it', async () => {
    const card = fakeSetupCard();
    const info = await readCardInfo(card.transmit);
    const result = await runPrompt([`${card.adminPin}\r`], (io) =>
      readCheckedAdminPin(
        card.transmit,
        { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
        io,
      ),
    );
    expect(successOf(result)).toStrictEqual({ kind: 'verified', adminPin: card.adminPin });
    expect(result.screen).toContain('Admin PIN tries left: 3');
  });

  it('asks again after a wrong PIN, with the tries the card reports', async () => {
    const card = fakeSetupCard();
    const info = await readCardInfo(card.transmit);
    const typed = [`${wrongAdminPin(card.adminPin)}\r`, `${card.adminPin}\r`];
    const result = await runPrompt(typed, (io) =>
      readCheckedAdminPin(
        card.transmit,
        { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
        io,
      ),
    );
    expect(successOf(result)).toMatchObject({ kind: 'verified' });
    expect(result.screen).toContain('Wrong admin PIN');
    expect(result.screen).toContain('Admin PIN tries left: 2');
    expect(card.state.adminPinTries).toBe(3);
  });

  it('warns before the final try, with no confirmation, and names the key in the slot without its address', async () => {
    const card = fakeSetupCard({ adminPinTries: 1 });
    const info = await readCardInfo(card.transmit);
    const address = addressOf(fakePublicKey());
    const result = await runPrompt([`${card.adminPin}\r`], (io) =>
      readCheckedAdminPin(
        card.transmit,
        { info, address, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
        io,
      ),
    );
    expect(successOf(result)).toMatchObject({ kind: 'verified' });
    expect(result.screen.indexOf(SETUP_MESSAGES.wipeWarningTitle.lastTry)).toBeGreaterThanOrEqual(0);
    expect(result.screen.indexOf(SETUP_MESSAGES.wipeWarningTitle.lastTry)).toBeLessThan(
      result.screen.indexOf(CARD_MESSAGES.adminPinPrompt),
    );
    expect(result.screen).toContain(SETUP_MESSAGES.wipeWarningItem.ethereumKey[0]);
    expect(result.screen).not.toContain(address);
    expect(result.screen).not.toContain('"yes"');
  });
});

describe('readCheckedAdminPin final try', () => {
  it('returns blocked after a wrong final try, and zeroes the PIN', async () => {
    const card = fakeSetupCard({ adminPinTries: 1, publicKey: fakePublicKey() });
    const info = await readCardInfo(card.transmit);
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${wrongAdminPin(card.adminPin)}\r`], (io) =>
        readCheckedAdminPin(
          card.transmit,
          { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
          io,
        ),
      ),
    );
    expect(successOf(result)).toStrictEqual({ kind: 'blocked', warned: true });
    expect(card.state.adminPinTries).toBe(0);
    expect(areAllZeroed(buffers)).toBe(true);
  });

  it('returns an unwarned block when the card drops to 0 tries on a try without the warning', async () => {
    const card = fakeSetupCard();
    const info = await readCardInfo(card.transmit);
    const transmit = blockingOnWrongAdminPin(card);
    const result = await runPrompt([`${wrongAdminPin(card.adminPin)}\r`], (io) =>
      readCheckedAdminPin(
        transmit,
        { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
        io,
      ),
    );
    expect(successOf(result)).toStrictEqual({ kind: 'blocked', warned: false });
    expect(result.screen).not.toContain(SETUP_MESSAGES.wipeWarningTitle.lastTry);
  });

  it('does not count a too-short entry as a try', async () => {
    const card = fakeSetupCard({ adminPinTries: 1 });
    const info = await readCardInfo(card.transmit);
    const short = faker.string.alphanumeric({ length: { min: 1, max: 7 } });
    const result = await runPrompt([`${short}\r`, `${card.adminPin}\r`], (io) =>
      readCheckedAdminPin(
        card.transmit,
        { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
        io,
      ),
    );
    expect(successOf(result)).toMatchObject({ kind: 'verified' });
    expect(card.headers.filter((header) => header === '00200083')).toHaveLength(1);
  });
});

describe('readCheckedAdminPin card failures', () => {
  it('rethrows a VERIFY failure that is not a wrong PIN, keeping the tries and zeroing the PIN', async () => {
    const card = fakeSetupCard();
    const info = await readCardInfo(card.transmit);
    const transmit = answerInstead(card.transmit, { '00200083': '6A80' });
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${card.adminPin}\r`], (io) =>
        readCheckedAdminPin(
          transmit,
          { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
          io,
        ),
      ),
    );
    expect(failureOf(result)).toBeInstanceOf(ApduStatusError);
    expect(card.state.adminPinTries).toBe(3);
    expect(result.screen).not.toContain(CARD_MESSAGES.wrongAdminPin);
    expect(areAllZeroed(buffers)).toBe(true);
  });

  it('rethrows when the card is unplugged at the check, without asking again', async () => {
    const card = fakeSetupCard();
    const info = await readCardInfo(card.transmit);
    const unplugged = new Error(faker.lorem.sentence());
    /**
     * Fails every APDU, as a removed card does.
     *
     * @returns {Promise<Buffer>} Never resolves; always rejects.
     */
    const transmit: Transmit = (): Promise<Buffer> => Promise.reject(unplugged);
    const result = await runPrompt([`${card.adminPin}\r`], (io) =>
      readCheckedAdminPin(
        transmit,
        { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
        io,
      ),
    );
    expect(failureOf(result)).toBe(unplugged);
    expect(result.screen.split(CARD_MESSAGES.adminPinPrompt)).toHaveLength(2);
  });

  it('cancels on Ctrl+C without touching the card', async () => {
    const card = fakeSetupCard({ adminPinTries: 1 });
    const info = await readCardInfo(card.transmit);
    const result = await runPrompt(['\u0003'], (io) =>
      readCheckedAdminPin(
        card.transmit,
        { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
        io,
      ),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(card.state.adminPinTries).toBe(1);
  });
});

describe('readCheckedAdminPin entries', () => {
  it('returns blocked at once, with no prompt, when the card has no try left', async () => {
    const card = fakeSetupCard({ adminPinTries: 0 });
    const info = await readCardInfo(card.transmit);
    const result = await runPrompt([], (io) =>
      readCheckedAdminPin(
        card.transmit,
        { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
        io,
      ),
    );
    expect(successOf(result)).toStrictEqual({ kind: 'blocked', warned: false });
    expect(result.screen).not.toContain(CARD_MESSAGES.adminPinPrompt);
  });

  it.each([0, 7])('refuses an entry of %d bytes without showing it, zeroes it, and asks again', async (length) => {
    const card = fakeSetupCard();
    const info = await readCardInfo(card.transmit);
    const short = fakePassphrase(length);
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${short}\r`, '\u0003'], (io) =>
        readCheckedAdminPin(
          card.transmit,
          { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
          io,
        ),
      ),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toContain(`${EMOJI.unavailable} ${CARD_MESSAGES.adminPinLength}\n`);
    expect(result.screen.split(CARD_MESSAGES.adminPinPrompt).length - 1).toBe(2);
    expect(areAllZeroed(buffers)).toBe(true);
  });

  it('gives up after three entries of the wrong length, spending no card try', async () => {
    const card = fakeSetupCard();
    const info = await readCardInfo(card.transmit);
    const typed = [`${fakePassphrase(7)}\r`, `${fakePassphrase(7)}\r`, `${fakePassphrase(7)}\r`];
    const result = await runPrompt(typed, (io) =>
      readCheckedAdminPin(
        card.transmit,
        { info, address: undefined, authenticationKey: { kind: 'empty' }, holdsConfigKey: false },
        io,
      ),
    );
    expect(asError(failureOf(result)).message).toBe(`Gave up after 3 failed attempts: ${CARD_MESSAGES.adminPinLength}`);
    expect(card.headers).not.toContain('00200083');
  });
});
