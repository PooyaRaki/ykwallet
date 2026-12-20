import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeCompressedPublicKey } from '#src/testing/faker.ts';
import { fakeP2wpkhAddress } from '#src/testing/faker-bitcoin.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { outputScriptFor } from '#src/modules/btc/tx/destination.ts';
import { p2sh, p2tr, p2pkh, p2wpkh, NETWORK, OutScript } from '@scure/btc-signer';

/**
 * The mainnet addresses of one random key, one per script type.
 *
 * @returns {{ address: string; script: Uint8Array }[]} Each address with the output script it pays to.
 */
function mainnetPayments(): { address: string; script: Uint8Array }[] {
  const key = fakeCompressedPublicKey();
  const xOnly = fakeCompressedPublicKey().subarray(1);
  return [p2wpkh(key, NETWORK), p2tr(xOnly, undefined, NETWORK), p2pkh(key, NETWORK), p2sh(p2wpkh(key), NETWORK)].map(
    (payment) => ({ address: payment.address ?? '', script: payment.script }),
  );
}

describe('outputScriptFor', () => {
  it('accepts p2wpkh, p2tr, p2pkh and p2sh mainnet addresses', () => {
    for (const { address, script } of mainnetPayments()) {
      expect(outputScriptFor(address, 'mainnet')).toStrictEqual(script);
    }
  });

  it('accepts a tb1q address on signet', () => {
    const address = fakeP2wpkhAddress('signet');
    expect(OutScript.decode(outputScriptFor(address, 'signet'))).toMatchObject({ type: 'wpkh' });
  });

  it('refuses a tb1q address on mainnet', () => {
    expect(() => outputScriptFor(fakeP2wpkhAddress('signet'), 'mainnet')).toThrow(
      BTC_TX_MESSAGES.wrongNetwork('mainnet'),
    );
  });

  it('refuses a bc1q address on signet', () => {
    expect(() => outputScriptFor(fakeP2wpkhAddress('mainnet'), 'signet')).toThrow(
      BTC_TX_MESSAGES.wrongNetwork('signet'),
    );
  });

  it('refuses a bech32 with one character changed', () => {
    const address = fakeP2wpkhAddress('mainnet');
    const index = faker.number.int({ min: 4, max: address.length - 1 });
    // Another character of the address itself, so the typo stays in the bech32 alphabet and only the checksum fails.
    const replacement = faker.helpers.arrayElement(
      Array.from(address.slice(4)).filter((character) => character !== address[index]),
    );
    const typo = `${address.slice(0, index)}${replacement}${address.slice(index + 1)}`;
    expect(() => outputScriptFor(typo, 'mainnet')).toThrow(BTC_TX_MESSAGES.invalidAddress);
  });

  it.each(['', 'bc1', 'not an address'])('refuses %j', (text) => {
    expect(() => outputScriptFor(text, 'mainnet')).toThrow(BTC_TX_MESSAGES.invalidAddress);
  });
});
