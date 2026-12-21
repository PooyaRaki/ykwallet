import { faker } from '@faker-js/faker';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { pinEntryOf } from '#src/testing/pin-entry-of.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { fakePin, fakeBytes, fakeScalar } from '#src/testing/faker.ts';
import { SECP256K1_HALF_N } from '#src/core/crypto/crypto.constants.ts';
import type { AuthenticationSigningRequest } from '#src/core/card/card.types.ts';
import { signWithAuthenticationKey } from '#src/core/card/authentication-signer.ts';

/**
 * Builds a signing request against a fake card, with a fresh PIN and no-op touch notice unless overridden.
 *
 * @param {FakeCard} card - The card that signs.
 * @param {readonly Buffer[]} digests - The 32-byte digests to sign.
 * @param {Partial<AuthenticationSigningRequest>} [overrides] - Fields to replace.
 *
 * @returns {AuthenticationSigningRequest} The request.
 */
function requestFor(
  card: FakeCard,
  digests: readonly Buffer[],
  overrides?: Partial<AuthenticationSigningRequest>,
): AuthenticationSigningRequest {
  return {
    transmit: card.transmit,
    digests,
    publicKey: card.bitcoinPublicKey,
    kdf: { kind: 'none' },
    pinEntry: pinEntryOf(() => Promise.resolve(Buffer.from(fakePin()))),
    onAwaitingTouch: () => undefined,
    ...overrides,
  };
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

    const signatures = await signWithAuthenticationKey(requestFor(card, digests));

    expect(card.headers.filter((header) => header === '00200082')).toHaveLength(1);
    expect(card.headers.filter((header) => header === '00880000')).toHaveLength(3);
    for (const [index, signature] of signatures.entries()) {
      expect(isValidSignature(signature, digests[index], card)).toBe(true);
    }
  });

  it('announces each touch with its position', async () => {
    const card = fakeCard();
    const touches: [number, number][] = [];

    await signWithAuthenticationKey(
      requestFor(card, fakeDigests(3), {
        onAwaitingTouch: (index: number, total: number): void => {
          touches.push([index, total]);
        },
      }),
    );

    expect(touches).toStrictEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it('returns low-S signatures when the card answers high-S', async () => {
    const card = fakeCard({ highS: true });
    const digests = fakeDigests(faker.number.int({ min: 1, max: 4 }));

    const signatures = await signWithAuthenticationKey(requestFor(card, digests));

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

    await expect(signWithAuthenticationKey(requestFor(card, fakeDigests(3)))).rejects.toThrow(
      CARD_MESSAGES.bitcoinSignatureMismatch,
    );
    expect(card.headers.filter((header) => header === '00880000')).toHaveLength(1);
  });

  it('zeroes the PIN buffer', async () => {
    const card = fakeCard();
    const pin = Buffer.from(fakePin());

    await signWithAuthenticationKey(
      requestFor(card, fakeDigests(1), { pinEntry: pinEntryOf(() => Promise.resolve(pin)) }),
    );

    expect(pin.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the PIN buffer when VERIFY fails, and signs nothing', async () => {
    const card = fakeCard({ verifyResponse: '6A 80' });
    const pin = Buffer.from(fakePin());

    await expect(
      signWithAuthenticationKey(requestFor(card, fakeDigests(1), { pinEntry: pinEntryOf(() => Promise.resolve(pin)) })),
    ).rejects.toThrow('SW=6A80');
    expect(pin.every((byte) => byte === 0)).toBe(true);
    expect(card.headers).not.toContain('00880000');
  });
});
