import { parseWith } from '#src/shared/validation/validation.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { ProtectedSettings } from '#src/core/config/config.types.ts';
import { protectedSettingsSchema } from '#src/core/config/config.schemas.ts';

/**
 * The decrypted configuration of one run, kept sealed in memory so the card is unlocked once per run. It holds the
 * JSON bytes, never the PIN or the card's key.
 */
export class ConfigCache {
  private readonly random: RandomBytes;
  private sealed: SealedSecret | undefined;

  /**
   * Creates an empty cache.
   *
   * @param {RandomBytes} random - Source of the sealing key and nonce.
   */
  constructor(random: RandomBytes) {
    this.random = random;
    this.sealed = undefined;
  }

  /**
   * Keeps a sealed copy of the decrypted settings, replacing any earlier one.
   *
   * @param {Buffer} json - The JSON of the protected settings (not modified; the caller zeroes it).
   */
  store(json: Buffer): void {
    this.clear();
    this.sealed = SealedSecret.seal(Buffer.from(json), this.random);
  }

  /**
   * Opens the sealed copy, validates it and zeroes the opened bytes.
   *
   * @returns {ProtectedSettings | undefined} The settings, or `undefined` when nothing is kept.
   */
  read(): ProtectedSettings | undefined {
    if (this.sealed === undefined) {
      return undefined;
    }
    const json = Buffer.alloc(this.sealed.length);
    try {
      this.sealed.openInto(json, 0);
      return parseWith(protectedSettingsSchema, JSON.parse(json.toString('utf8')), CONFIG_MESSAGES.configContext);
    } finally {
      json.fill(0);
    }
  }

  /** Destroys the sealed copy, if any. */
  clear(): void {
    this.sealed?.destroy();
    this.sealed = undefined;
  }
}
