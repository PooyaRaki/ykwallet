import { type Hex, recoverAddress } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'bun:test';
import { fakePin, fakeHash } from '#src/testing/faker.ts';
import { signSafeTxHash } from '#src/features/sign/safe/safe-signer.ts';

const hash: Hex = fakeHash();

describe('Safe hash signing', () => {
  it('reads the PIN, verifies it, zeroes it, then signs and returns a low-s signature recovering to the signer', async () => {
    const card = fakeCard();
    const typed = fakePin();
    const pin = Buffer.from(typed);
    const events: string[] = [];
    const signature = await signSafeTxHash({
      transmit: card.transmit,
      hash,
      signer: card.address,
      kdf: { kind: 'none' },
      readPin: () => {
        events.push('pin');
        return Promise.resolve(pin);
      },
      observer: { onAwaitingTouch: () => events.push('touch') },
    });
    expect(await recoverAddress({ hash, signature })).toBe(card.address);
    expect(BigInt(`0x${signature.slice(66, 130)}`) <= 2n ** 255n).toBe(true);
    expect(events).toEqual(['pin', 'touch']);
    expect(card.headers).toEqual(['00200081', '002A9E9A']);
    expect(card.verifiedPins).toEqual([Buffer.from(typed)]);
    expect(pin.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the PIN and does not sign when VERIFY fails', async () => {
    const card = fakeCard({ verifyResponse: '63 C2' });
    const pin = Buffer.from(fakePin());
    const pending = signSafeTxHash({
      transmit: card.transmit,
      hash,
      signer: card.address,
      kdf: { kind: 'none' },
      readPin: () => Promise.resolve(pin),
      observer: { onAwaitingTouch: () => undefined },
    });
    await expect(pending).rejects.toThrow('2 tries left');
    expect(pin.every((byte) => byte === 0)).toBe(true);
    expect(card.headers).toEqual(['00200081']);
  });

  it('refuses a signature that does not recover to the chosen signer', async () => {
    const card = fakeCard();
    const pending = signSafeTxHash({
      transmit: card.transmit,
      hash,
      signer: fakeCard().address,
      kdf: { kind: 'none' },
      readPin: () => Promise.resolve(Buffer.from(fakePin())),
      observer: { onAwaitingTouch: () => undefined },
    });
    await expect(pending).rejects.toThrow('Signature does not recover to the YubiKey address');
  });
});
