import { type Hex, recoverAddress } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { fakePin, fakeHash } from '#src/testing/faker.ts';
import { signWithCard } from '#src/core/card/card-signer.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { SECP256K1_HALF_N } from '#src/core/crypto/crypto.constants.ts';
import { verifySigningPin } from '#src/core/openpgp/openpgp-commands.ts';

const hash: Hex = fakeHash();

/**
 * Verifies a PIN for one signature, then signs.
 *
 * @param {FakeCard} card - The card.
 * @param {Hex} [signer] - The address expected to sign; the card's own by default.
 * @param {() => void} [onAwaitingTouch] - Called when the touch is due.
 *
 * @returns {Promise<Hex>} The signature.
 */
async function unlockAndSign(card: FakeCard, signer?: Hex, onAwaitingTouch?: () => void): Promise<Hex> {
  await verifySigningPin(card.transmit, Buffer.from(fakePin()), card.kdf);
  return await signWithCard({
    transmit: card.transmit,
    hash,
    signer: signer ?? card.address,
    onAwaitingTouch: onAwaitingTouch ?? ((): void => undefined),
  });
}

describe('signWithCard', () => {
  it('returns a low-s signature recovering to the signer when the card answers high-s', async () => {
    const card = fakeCard({ highS: true });
    const signature = await unlockAndSign(card);
    expect(await recoverAddress({ hash, signature })).toBe(card.address);
    expect(BigInt(`0x${signature.slice(66, 130)}`) <= SECP256K1_HALF_N).toBe(true);
  });

  it('announces the touch before it asks the card to sign', async () => {
    const card = fakeCard();
    const sentAtTouch: string[] = [];
    await unlockAndSign(card, undefined, () => {
      sentAtTouch.push(...card.headers);
    });
    expect(sentAtTouch).toStrictEqual(['00200081']);
    expect(card.headers).toStrictEqual(['00200081', '002A9E9A']);
  });

  it('refuses a signature that does not recover to the chosen signer', async () => {
    await expect(unlockAndSign(fakeCard(), fakeCard().address)).rejects.toThrow(
      'Signature does not recover to the YubiKey address',
    );
  });
});
