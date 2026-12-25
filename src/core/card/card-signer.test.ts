import { type Hex, recoverAddress } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { fakePin, fakeHash } from '#src/testing/faker.ts';
import { pinEntryOf } from '#src/testing/pin-entry-of.ts';
import { signWithCard } from '#src/core/card/card-signer.ts';
import { SECP256K1_HALF_N } from '#src/core/crypto/crypto.constants.ts';

const hash: Hex = fakeHash();

describe('signWithCard', () => {
  it('returns a low-s signature recovering to the signer when the card answers high-s', async () => {
    const card = fakeCard({ highS: true });
    const signature = await signWithCard({
      transmit: card.transmit,
      hash,
      signer: card.address,
      kdf: { kind: 'none' },
      pinEntry: pinEntryOf(() => Promise.resolve(Buffer.from(fakePin()))),
      onAwaitingTouch: () => undefined,
    });
    expect(await recoverAddress({ hash, signature })).toBe(card.address);
    expect(BigInt(`0x${signature.slice(66, 130)}`) <= SECP256K1_HALF_N).toBe(true);
  });

  it('reads the PIN, verifies it and zeroes it, then waits for the touch and signs', async () => {
    const card = fakeCard();
    const typed = fakePin();
    const pin = Buffer.from(typed);
    const events: string[] = [];
    await signWithCard({
      transmit: card.transmit,
      hash,
      signer: card.address,
      kdf: { kind: 'none' },
      pinEntry: pinEntryOf(() => {
        events.push('pin');
        return Promise.resolve(pin);
      }),
      onAwaitingTouch: () => {
        events.push('touch');
      },
    });
    expect(events).toStrictEqual(['pin', 'touch']);
    expect(card.headers).toStrictEqual(['00200081', '002A9E9A']);
    expect(card.verifiedPins).toStrictEqual([Buffer.from(typed)]);
    expect(pin.every((byte) => byte === 0)).toBe(true);
  });
});

describe('signWithCard when the card misbehaves', () => {
  it('zeroes the PIN and does not sign when VERIFY fails', async () => {
    const card = fakeCard({ verifyResponse: '6A 80' });
    const pin = Buffer.from(fakePin());
    const pending = signWithCard({
      transmit: card.transmit,
      hash,
      signer: card.address,
      kdf: { kind: 'none' },
      pinEntry: pinEntryOf(() => Promise.resolve(pin)),
      onAwaitingTouch: () => undefined,
    });
    await expect(pending).rejects.toThrow('SW=6A80');
    expect(pin.every((byte) => byte === 0)).toBe(true);
    expect(card.headers).toStrictEqual(['00200081']);
  });

  it('refuses a signature that does not recover to the chosen signer', async () => {
    const card = fakeCard();
    const pending = signWithCard({
      transmit: card.transmit,
      hash,
      signer: fakeCard().address,
      kdf: { kind: 'none' },
      pinEntry: pinEntryOf(() => Promise.resolve(Buffer.from(fakePin()))),
      onAwaitingTouch: () => undefined,
    });
    await expect(pending).rejects.toThrow('Signature does not recover to the YubiKey address');
  });
});
