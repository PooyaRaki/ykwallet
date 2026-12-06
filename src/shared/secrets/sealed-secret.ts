import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import type { RandomBytes } from '#src/shared/secrets/random.types.ts';
import { SEALED_SECRET_MESSAGES } from '#src/shared/secrets/sealed-secret.messages.ts';
import { SEALED_SECRET_KEY_LENGTH, SEALED_SECRET_NONCE_LENGTH } from '#src/shared/secrets/sealed-secret.constants.ts';

/**
 * A secret kept encrypted in memory (XChaCha20-Poly1305 with a throwaway key) until it is opened straight into the
 * buffer that needs it. Call `destroy` when it is no longer needed.
 */
export class SealedSecret {
  /** Plaintext length in bytes. */
  readonly length: number;
  private readonly key: Buffer;
  private readonly nonce: Buffer;
  private readonly ciphertext: Uint8Array;
  private destroyed: boolean;

  /**
   * Creates a sealed secret from already encrypted data. Use `SealedSecret.seal` instead.
   *
   * @param {Buffer} key - The cipher key; owned (and zeroed on destroy) by this object.
   * @param {Buffer} nonce - The cipher nonce; owned (and zeroed on destroy) by this object.
   * @param {Uint8Array} ciphertext - The encrypted secret with its authentication tag; owned (and zeroed on destroy)
   * by this object.
   * @param {number} length - The plaintext length in bytes.
   */
  private constructor(key: Buffer, nonce: Buffer, ciphertext: Uint8Array, length: number) {
    this.key = key;
    this.nonce = nonce;
    this.ciphertext = ciphertext;
    this.length = length;
    this.destroyed = false;
  }

  /**
   * Encrypts a secret under a fresh random key and nonce.
   *
   * @param {Uint8Array} plaintext - The secret. It is zeroed before this returns, so the caller must not need it again.
   * @param {RandomBytes} random - Source of the key and the nonce.
   *
   * @returns {SealedSecret} The sealed secret.
   */
  static seal(plaintext: Uint8Array, random: RandomBytes): SealedSecret {
    const key = random(SEALED_SECRET_KEY_LENGTH);
    const nonce = random(SEALED_SECRET_NONCE_LENGTH);
    const ciphertext = xchacha20poly1305(key, nonce).encrypt(plaintext);
    const secret = new SealedSecret(key, nonce, ciphertext, plaintext.length);
    plaintext.fill(0);
    return secret;
  }

  /**
   * Decrypts the secret into `target`. The decrypted temporary is zeroed; the caller owns (and must zero) `target`.
   *
   * @param {Buffer} target - Receives the plaintext.
   * @param {number} offset - Index in `target` where the plaintext starts.
   *
   * @throws {Error} If the secret was destroyed, or `target` has fewer than `length` bytes from `offset`.
   */
  openInto(target: Buffer, offset: number): void {
    if (this.destroyed) {
      throw new Error(SEALED_SECRET_MESSAGES.destroyed);
    }
    if (offset < 0 || offset + this.length > target.length) {
      throw new Error(SEALED_SECRET_MESSAGES.targetTooSmall);
    }
    const plaintext = xchacha20poly1305(this.key, this.nonce).decrypt(this.ciphertext);
    try {
      target.set(plaintext, offset);
    } finally {
      plaintext.fill(0);
    }
  }

  /** Zeroes the key, the nonce and the ciphertext, so the secret can never be opened again. Safe to repeat. */
  destroy(): void {
    this.destroyed = true;
    this.key.fill(0);
    this.nonce.fill(0);
    this.ciphertext.fill(0);
  }
}
