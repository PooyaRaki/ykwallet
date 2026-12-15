import { faker } from '@faker-js/faker';
import { fakePcsc } from '#src/testing/sign-run.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { timing } from '#src/testing/testing.constants.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { BITCOIN_SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import type { YubiKeyModule, BitcoinYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import { fakePin, fakeBytes, fakeReaderName, fakeBitcoinNetwork } from '#src/testing/faker.ts';

/**
 * Builds the module over one reader holding the card, for discovery and then a session.
 *
 * @param {FakeCard} card - The card in the reader.
 *
 * @returns {YubiKeyModule} The module.
 */
function moduleWithCard(card: FakeCard): YubiKeyModule {
  const reader = new FakeReader(fakeReaderName(), { card });
  return createYubiKeyModule({ createPcscContext: fakePcsc([reader], [reader]).factory, timing });
}

/**
 * Discovers the card's Bitcoin key and returns it, failing the test when it is not offered.
 *
 * @param {YubiKeyModule} module - The module to discover with.
 *
 * @returns {Promise<BitcoinYubiKey>} The listed key.
 */
async function discoverOnlyKey(module: YubiKeyModule): Promise<BitcoinYubiKey> {
  const [key] = await module.discoverBitcoin('refuse', fakeBitcoinNetwork());
  if (key?.available !== true) {
    throw new TypeError('The card was not offered');
  }
  return key;
}

/**
 * Checks a compact signature against the card's Bitcoin key.
 *
 * @param {Buffer} signature - The 64-byte compact signature.
 * @param {Buffer | undefined} digest - The 32-byte digest it should sign.
 * @param {FakeCard} card - The card whose authentication key should have signed.
 *
 * @returns {boolean} `true` when the signature verifies.
 */
function isValidSignature(signature: Buffer, digest: Buffer | undefined, card: FakeCard): boolean {
  return secp256k1.verify(signature, digest ?? Buffer.alloc(0), card.bitcoinPublicKey, { prehash: false });
}

describe('createYubiKeyModule for Bitcoin', () => {
  it('applies the Bitcoin card policy in discovery', async () => {
    const found = await moduleWithCard(fakeCard({ authUif: '00 20' })).discoverBitcoin('refuse', fakeBitcoinNetwork());

    expect(found[0]).toHaveProperty('reason', expect.stringContaining(CARD_MESSAGES.authenticationTouchPolicy('off')));
  });

  it('signs digests in a verified Bitcoin session', async () => {
    const card = fakeCard();
    const module = moduleWithCard(card);
    const listed = await discoverOnlyKey(module);
    const digests = faker.helpers.multiple(() => fakeBytes(32), { count: { min: 1, max: 3 } });

    const signatures = successOf(
      await runPrompt([`${fakePin()}\r`], (io) =>
        module.withVerifiedBitcoinSession(
          listed,
          { allowlist: BITCOIN_SIGN_COMMANDS, guard: () => (): void => undefined },
          (transmit, identity) => module.signDigestsWithPin({ transmit, identity, digests, io }),
        ),
      ),
    );

    expect(signatures).toHaveLength(digests.length);
    for (const [index, signature] of signatures.entries()) {
      expect(isValidSignature(signature, digests[index], card)).toBe(true);
    }
  });
});
