import { faker } from '@faker-js/faker';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { verifyUserPin } from '#src/core/openpgp/openpgp-commands.ts';
import { fakePin, fakeBytes, fakeScalar } from '#src/testing/faker.ts';
import { SECP256K1_HALF_N } from '#src/core/crypto/crypto.constants.ts';
import { signWithAuthenticationKey } from '#src/core/card/authentication-signer.ts';

/**
 * Verifies a PIN on a fake card, then signs the digests.
 *
 * @param {FakeCard} card - The card that signs.
 * @param {readonly Buffer[]} digests - The 32-byte digests to sign.
 * @param {(index: number, total: number) => void} [onAwaitingTouch] - Called before each touch.
 *
 * @returns {Promise<Buffer[]>} The signatures.
 */
async function unlockAndSign(
  card: FakeCard,
  digests: readonly Buffer[],
  onAwaitingTouch?: (index: number, total: number) => void,
): Promise<Buffer[]> {
  await verifyUserPin(card.transmit, Buffer.from(fakePin()), card.kdf);
  return await signWithAuthenticationKey({
    transmit: card.transmit,
    digests,
    publicKey: card.bitcoinPublicKey,
    onAwaitingTouch: onAwaitingTouch ?? ((): void => undefined),
  });
}

/**
 * Random 32-byte digests.
 *
 * @param {number} count - How many.
 *
 * @returns {Buffer[]} The digests.
 */
function fakeDigests(count: number): Buffer[] {
  return faker.helpers.multiple(() => fakeBytes(32), { count });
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

describe('signWithAuthenticationKey', () => {
  it('signs every digest after one PIN verify', async () => {
    const card = fakeCard();
    const digests = fakeDigests(3);

    const signatures = await unlockAndSign(card, digests);

    expect(card.headers.filter((header) => header === '00200082')).toHaveLength(1);
    expect(card.headers.filter((header) => header === '00880000')).toHaveLength(3);
    for (const [index, signature] of signatures.entries()) {
      expect(isValidSignature(signature, digests[index], card)).toBe(true);
    }
  });

  it('announces each touch with its position', async () => {
    const card = fakeCard();
    const touches: [number, number][] = [];

    await unlockAndSign(card, fakeDigests(3), (index: number, total: number): void => {
      touches.push([index, total]);
    });

    expect(touches).toStrictEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it('returns low-S signatures when the card answers high-S', async () => {
    const card = fakeCard({ highS: true });
    const digests = fakeDigests(faker.number.int({ min: 1, max: 4 }));

    const signatures = await unlockAndSign(card, digests);

    for (const [index, signature] of signatures.entries()) {
      expect(signature).toHaveLength(64);
      expect(BigInt(`0x${signature.subarray(32).toString('hex')}`) <= SECP256K1_HALF_N).toBe(true);
      expect(isValidSignature(signature, digests[index], card)).toBe(true);
    }
  });
});

describe('signWithAuthenticationKey when the card misbehaves', () => {
  it('refuses a signature from another key, and stops after the first digest', async () => {
    const card = fakeCard({ authSigningKey: fakeScalar() });

    await expect(unlockAndSign(card, fakeDigests(3))).rejects.toThrow(CARD_MESSAGES.bitcoinSignatureMismatch);
    expect(card.headers.filter((header) => header === '00880000')).toHaveLength(1);
  });
});
