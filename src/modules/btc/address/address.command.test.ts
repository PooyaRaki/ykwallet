import { faker } from '@faker-js/faker';
import { runBtc } from '#src/testing/btc-run.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { areAllResetAndReleased } from '#src/testing/sign-run.ts';
import type { Run, FakeCard } from '#src/testing/testing.types.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { fakePin, fakeFlag, fakeReaderName } from '#src/testing/faker.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';
import { CONFIG_KEY_COMMANDS, BITCOIN_SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';

/** The headers (CLA INS P1 P2, upper-case hex) the Bitcoin signing allowlist lets through. */
const ALLOWED_HEADERS: ReadonlySet<string> = new Set(
  BITCOIN_SIGN_COMMANDS.map(({ ins, p1, p2 }) => Buffer.from([0x00, ins, p1, p2]).toString('hex').toUpperCase()),
);

/**
 * Runs `ykwallet btc address` over one fake card, on a network.
 *
 * @param {BitcoinNetwork} network - The configured network.
 * @param {FakeCard} [card] - The card; a set-up one by default.
 *
 * @returns {Promise<{ run: Run; card: FakeCard; reader: FakeReader }>} The run, the card and its reader.
 */
async function proveBitcoinAddress(
  network: BitcoinNetwork,
  card?: FakeCard,
): Promise<{ run: Run; card: FakeCard; reader: FakeReader }> {
  const used = card ?? fakeCard();
  const reader = new FakeReader(fakeReaderName(), { card: used });
  const fakes = { config: { config: { bitcoin: { network } } } };
  const run = await runBtc(['address'], [[reader], [reader]], ['y\r', `${fakePin()}\r`], fakes);
  return { run, card: used, reader };
}

describe('runBtcAddressCommand', () => {
  it('prints the bc1q address after the challenge signs', async () => {
    const { run, card, reader } = await proveBitcoinAddress('mainnet');
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${p2wpkhAddress(card.bitcoinPublicKey, 'mainnet')}\n`);
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(2);
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt).at(-1)).toContain(
      `${BTC_TX_MESSAGES.networkNotice('mainnet')}\n${EMOJI.key} ${BTC_ADDRESS_MESSAGES.proofNotice}\n`,
    );
    expect(run.stderr).toContain(BTC_ADDRESS_MESSAGES.proven);
    expect(card.headers).toContain('00880000');
    expect(areAllResetAndReleased([reader], run.contexts)).toBe(true);
  });

  it('prints tb1q on signet', async () => {
    const { run, card } = await proveBitcoinAddress('signet');
    expect(run.stdout).toBe(`${p2wpkhAddress(card.bitcoinPublicKey, 'signet')}\n`);
    expect(run.stdout).toStartWith('tb1q');
  });

  it('never sends PSO:CDS or any write, nor could it', async () => {
    const { run, card } = await proveBitcoinAddress('mainnet');
    expect(card.headers.filter((header) => !ALLOWED_HEADERS.has(header))).toStrictEqual([]);
    expect(card.headers).not.toContain('002A9E9A');
    expect(run.allowlists).toStrictEqual([CONFIG_KEY_COMMANDS, BITCOIN_SIGN_COMMANDS]);
  });

  it.each([
    ['without a bitcoin key', { emptyAuthSlot: true }, CARD_MESSAGES.emptyBitcoinSlot],
    ['whose authentication key is not a bitcoin key', { foreignAuthKey: true }, CARD_MESSAGES.notBitcoinKey],
  ])('refuses a card %s, pointing to setup', async (_case, options, message) => {
    const reader = new FakeReader(fakeReaderName(), { card: fakeCard(options) });
    const run = await runBtc(['address'], [[reader], [reader]], ['y\r']);
    expect(run.exitCode).toBe(1);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain(message);
  });
});

describe('runBtcAddressCommand arguments', () => {
  it('refuses arguments before touching a card or the terminal', async () => {
    const run = await runBtc(['address', faker.string.alpha(8)], [[]]);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(BTC_ADDRESS_MESSAGES.noArguments(BTC_ADDRESS_MESSAGES.usage));
    expect(run.terminal.rawModes).toStrictEqual([]);
    expect(run.contexts).toStrictEqual([]);
  });

  it('refuses an option', async () => {
    const flag = fakeFlag();
    const run = await runBtc(['address', flag], [[]]);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(`Unknown option "${flag}". Run ykwallet btc address --help.`);
  });
});
