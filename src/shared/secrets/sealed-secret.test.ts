import { faker } from '@faker-js/faker';
import { fakeBytes } from '#src/testing/faker.ts';
import { it, vi, expect, describe } from 'vitest';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';

describe('SealedSecret', () => {
  it('opens the plaintext into the target at the offset and leaves other bytes alone', () => {
    const plaintext = fakeBytes(32);
    const expected = Buffer.from(plaintext);
    const secret = SealedSecret.seal(plaintext, fakeBytes);
    const offset = faker.number.int({ min: 1, max: 20 });
    const target = fakeBytes(offset + 32 + 10);
    const before = Buffer.from(target);

    secret.openInto(target, offset);

    expect(secret).toHaveLength(32);
    expect(target.subarray(offset, offset + 32)).toStrictEqual(expected);
    expect(target.subarray(0, offset)).toStrictEqual(before.subarray(0, offset));
    expect(target.subarray(offset + 32)).toStrictEqual(before.subarray(offset + 32));
  });

  it('zeroes the plaintext it was given', () => {
    const plaintext = fakeBytes(32);

    SealedSecret.seal(plaintext, fakeBytes);

    expect(plaintext.every((byte) => byte === 0)).toBe(true);
  });

  it('refuses to open after destroy, and destroy can be repeated', () => {
    const secret = SealedSecret.seal(fakeBytes(32), fakeBytes);

    secret.destroy();
    secret.destroy();

    expect(() => secret.openInto(Buffer.alloc(32), 0)).toThrow('Secret destroyed');
  });

  it('writes nothing into a target that is too short', () => {
    const secret = SealedSecret.seal(fakeBytes(32), fakeBytes);
    const target = Buffer.alloc(40);

    expect(() => secret.openInto(target, 9)).toThrow();
    expect(target.every((byte) => byte === 0)).toBe(true);
  });

  it('draws a 32-byte key and a fresh 24-byte nonce for every seal', () => {
    const random = vi.fn(fakeBytes);
    const bytes = fakeBytes(32);

    SealedSecret.seal(Buffer.from(bytes), random);
    SealedSecret.seal(Buffer.from(bytes), random);

    expect(random.mock.calls.map(([length]) => length)).toStrictEqual([32, 24, 32, 24]);
  });
});
