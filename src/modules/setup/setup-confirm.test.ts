import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import type { SetupSlot } from '#src/modules/setup/setup.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { fakeAddress, fakeCardInfo, fakePublicKey } from '#src/testing/faker.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { isWipeConfirmed, showWipeWarning, confirmOverwrite } from '#src/modules/setup/setup-confirm.ts';

/**
 * The card a wipe warning is about.
 *
 * @param {Partial<SetupSlot>} [slot] - The parts under test: the address in the signature slot (none by default),
 * what the authentication slot holds (nothing by default), and whether the card holds the configuration's key (no by
 * default).
 *
 * @returns {SetupSlot} The slot.
 */
function setupSlot(slot?: Partial<SetupSlot>): SetupSlot {
  return {
    info: fakeCardInfo(),
    address: undefined,
    authenticationKey: { kind: 'empty' },
    holdsConfigKey: false,
    ...slot,
  };
}

describe('confirmOverwrite', () => {
  const keys = { hasEthereumKey: true, hasBitcoinKey: false, hasOtherAuthenticationKey: false };

  it('names the key and the consequences, and proceeds on "overwrite"', async () => {
    const result = await runPrompt(['overwrite\r'], (io) => confirmOverwrite(keys, io));
    expect(result.settled.status).toBe('fulfilled');
    expect(result.screen).toContain(SETUP_MESSAGES.overwriteTitle);
    expect(result.screen).toContain(`  • ${SETUP_MESSAGES.overwriteItem.ethereum[0]}`);
    expect(result.screen).toContain(SETUP_MESSAGES.cannotBeUndone);
    expect(result.screen).not.toContain(SETUP_MESSAGES.overwriteItem.bitcoin[0]);
  });

  it('lists every key as a bullet, in slot order, between the list head and the closing line', async () => {
    const allKeys = { hasEthereumKey: true, hasBitcoinKey: true, hasOtherAuthenticationKey: true };
    const { screen } = await runPrompt(['overwrite\r'], (io) => confirmOverwrite(allKeys, io));
    const { ethereum, bitcoin, otherAuthentication } = SETUP_MESSAGES.overwriteItem;
    const order = [
      SETUP_MESSAGES.overwriteListHead,
      `  • ${ethereum[0]}`,
      `    ${ethereum[1]}`,
      `  • ${bitcoin[0]}`,
      `  • ${otherAuthentication[0]}`,
      SETUP_MESSAGES.cannotBeUndone,
    ].map((text) => screen.indexOf(text));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect(order).toStrictEqual([...order].sort((a, b) => a - b));
  });

  it.each(['', 'o', 'overwrit'])('aborts on %p', async (typed) => {
    const result = await runPrompt([`${typed}\r`], (io) => confirmOverwrite(keys, io));
    expect(asError(failureOf(result)).message).toBe('Setup aborted by user');
  });

  it.each(['yes', 'Overwrite', 'overwrite!'])('rejects %p', async (typed) => {
    const result = await runPrompt([`${typed}\r`], (io) => confirmOverwrite(keys, io));
    expect(asError(failureOf(result)).message).toBe('Invalid Confirmation: not an accepted answer');
  });

  it('cancels on Ctrl+D', async () => {
    const result = await runPrompt(['\u0004'], (io) => confirmOverwrite(keys, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});

describe('showWipeWarning', () => {
  it.each(['lastTry', 'blocked'] as const)('lists what a %s wipe does, naming the Ethereum key apart', async (kind) => {
    const { screen } = await runPrompt([], (io) =>
      Promise.resolve(showWipeWarning(kind, setupSlot({ address: fakeAddress() }), io)),
    );
    const item = SETUP_MESSAGES.wipeWarningItem;
    expect(screen).toContain(SETUP_MESSAGES.wipeWarningTitle[kind]);
    const order = [
      SETUP_MESSAGES.wipeWarningListHead,
      `  • ${item.ethereumKey[0]}`,
      `  • ${item.otherKeys[0]}`,
      `  • ${item.pins[0]}`,
      SETUP_MESSAGES.cannotBeUndone,
    ].map((text) => screen.indexOf(text));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect(order).toStrictEqual([...order].sort((a, b) => a - b));
    expect(screen).not.toContain(item.allKeys[0]);
  });

  it('says every key is deleted when the signature slot is empty', async () => {
    const { screen } = await runPrompt([], (io) => Promise.resolve(showWipeWarning('lastTry', setupSlot(), io)));
    const item = SETUP_MESSAGES.wipeWarningItem;
    expect(screen).toContain(`  • ${item.allKeys[0]}`);
    expect(screen).not.toContain(item.ethereumKey[0]);
    expect(screen).not.toContain(item.otherKeys[0]);
  });
});

describe('showWipeWarning on a card with a Bitcoin key', () => {
  it.each([
    ['after the Ethereum key', fakeAddress()],
    ['alone when the signature slot is empty', undefined],
  ])('names the Bitcoin key %s', async (_name, address) => {
    const authenticationKey = { kind: 'bitcoin', publicKey: fakePublicKey() } as const;
    const { screen } = await runPrompt([], (io) =>
      Promise.resolve(showWipeWarning('lastTry', setupSlot({ address, authenticationKey }), io)),
    );
    const item = SETUP_MESSAGES.wipeWarningItem;
    const bullets = screen.split('\n').filter((line) => line.includes('  • '));
    const expected = [
      ...(address === undefined ? [] : [item.ethereumKey[0]]),
      item.bitcoinKey[0],
      item.remainingKeys[0],
      item.pins[0],
    ];
    expect(bullets).toHaveLength(expected.length);
    for (const [index, text] of expected.entries()) {
      expect(bullets[index]).toContain(`  • ${text}`);
    }
  });

  it('does not call another key in the authentication slot a Bitcoin key', async () => {
    const slot = setupSlot({ address: fakeAddress(), authenticationKey: { kind: 'other' } });
    const { screen } = await runPrompt([], (io) => Promise.resolve(showWipeWarning('lastTry', slot, io)));
    expect(screen).toContain(`  • ${SETUP_MESSAGES.wipeWarningItem.otherKeys[0]}`);
    expect(screen).not.toContain(SETUP_MESSAGES.wipeWarningItem.bitcoinKey[0]);
  });
});

describe('showWipeWarning on the configuration card', () => {
  it.each([true, false])(
    'names the key of the encrypted configuration only when it is there: %s',
    async (holdsConfigKey) => {
      const { screen } = await runPrompt([], (io) =>
        Promise.resolve(showWipeWarning('blocked', setupSlot({ holdsConfigKey }), io)),
      );
      expect(screen.includes(`  • ${SETUP_MESSAGES.wipeWarningItem.configKey[0]}`)).toBe(holdsConfigKey);
    },
  );
});

describe('isWipeConfirmed', () => {
  it.each(['y', 'Y'])('wipes on %s', async (answer) => {
    const result = await runPrompt([`${answer}\r`], (io) => isWipeConfirmed(io));
    expect(successOf(result)).toBe(true);
    expect(result.screen).toContain('(y/N)');
  });

  it.each(['n', 'N', ''])('keeps the card on %j', async (answer) => {
    expect(successOf(await runPrompt([`${answer}\r`], (io) => isWipeConfirmed(io)))).toBe(false);
  });

  it('keeps the card on any other character', async () => {
    const other = faker.helpers.arrayElement('abcdefghijklmopqrstuvwxz0123456789'.split(''));
    expect(successOf(await runPrompt([`${other}\r`], (io) => isWipeConfirmed(io)))).toBe(false);
  });

  it('cancels on Ctrl+C', async () => {
    const result = await runPrompt(['\u0003'], (io) => isWipeConfirmed(io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});
