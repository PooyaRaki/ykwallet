import { parseWith } from '#src/shared/validation/validation.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { ProtectedSettings } from '#src/core/config/config.types.ts';
import { protectedSettingsSchema } from '#src/core/config/config.schemas.ts';

/**
 * The decrypted configuration of one run, kept sealed in memory so it is read from the card once per run. It holds the
 * JSON bytes of one card's settings, never the PIN or the card's key.
 */
export class ConfigCache {
  private readonly random: RandomBytes;
  private sealed: SealedSecret | undefined;
  private serial: string | undefined;

  /**
   * Creates an empty cache.
   *
   * @param {RandomBytes} random - Source of the sealing key and nonce.
   */
  constructor(random: RandomBytes) {
    this.random = random;
    this.sealed = undefined;
    this.serial = undefined;
  }

  /**
   * Keeps a sealed copy of the decrypted settings, replacing any earlier one.
   *
   * @param {string} serial - Serial of the card the settings belong to.
   * @param {Buffer} json - The JSON of the protected settings (not modified; the caller zeroes it).
   */
  store(serial: string, json: Buffer): void {
    this.clear();
    this.serial = serial;
    this.sealed = SealedSecret.seal(Buffer.from(json), this.random);
  }

  /**
   * Opens the sealed copy, validates it and zeroes the opened bytes.
   *
   * @param {string} serial - The card whose settings are asked for.
   *
   * @returns {ProtectedSettings | undefined} The settings, or `undefined` when none are kept for that card.
   */
  read(serial: string): ProtectedSettings | undefined {
    if (this.sealed === undefined || this.serial !== serial) {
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
