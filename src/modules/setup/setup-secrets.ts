import { painterFor } from '#src/core/terminal/painter.ts';
import { readNewPin } from '#src/core/card/new-pin-entry.ts';
import { retryEntry } from '#src/core/terminal/entry-retry.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { PRINTABLE_ASCII } from '#src/shared/text/text.constants.ts';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { readConfirmed } from '#src/core/terminal/confirmed-entry.ts';
import { emojiTitle, sectionHeading } from '#src/core/terminal/layout.ts';
import type { PinPlan, SeedOrigin } from '#src/modules/setup/setup.types.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { PASSPHRASE_MAX_LENGTH } from '#src/modules/setup/setup.constants.ts';

/**
 * Checks a passphrase: 1 to 256 bytes, every byte printable ASCII.
 *
 * @param {Buffer} entry - The passphrase bytes; not changed.
 *
 * @throws {EntryRefusedError} If the length or a byte is out of range (the message never includes the passphrase).
 */
function assertValidPassphrase(entry: Buffer): void {
  if (entry.length === 0 || entry.length > PASSPHRASE_MAX_LENGTH) {
    throw new EntryRefusedError(SETUP_MESSAGES.passphraseLength);
  }
  if (entry.some((byte) => byte < PRINTABLE_ASCII.FIRST || byte > PRINTABLE_ASCII.LAST)) {
    throw new EntryRefusedError(CRYPTO_MESSAGES.passphraseNotAscii);
  }
}

/**
 * Collects the new admin PIN and the new user PIN, given the admin PIN the card has accepted. Both are always required,
 * whatever PINs the card had. A refused entry (wrong length, mismatch, factory
 * default) can be typed again, 3 attempts in all.
 *
 * @param {Buffer} adminPin - The admin PIN the card accepted; it becomes part of the plan, or is zeroed on a throw.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<PinPlan>} The PINs; the caller must zero every buffer in it. On a throw, all are zeroed already.
 * @throws {Error} If an entry is refused 3 times.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readPinPlan(adminPin: Buffer, io: PromptIo): Promise<PinPlan> {
  let newAdminPin: Buffer | undefined;
  try {
    newAdminPin = await retryEntry(() => readNewPin('admin', io), io);
    const newUserPin = await retryEntry(() => readNewPin('user', io), io);
    return { adminPin, newAdminPin, newUserPin };
  } catch (error) {
    adminPin.fill(0);
    newAdminPin?.fill(0);
    throw error;
  }
}

/**
 * Explains the BIP-39 passphrase, which every seed-backed key requires, and reads it twice, offering to type it again
 * each time it is refused (3 attempts in all). There is no way to skip it.
 *
 * @param {SeedOrigin} origin - A new seed or a restored one; picks the explanation.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer>} The passphrase bytes; the caller must zero them.
 * @throws {Error} If the passphrase is refused 3 times (entries differ, empty, too long or not printable ASCII), or
 * refused and the user declines to try again.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function askPassphrase(origin: SeedOrigin, io: PromptIo): Promise<Buffer> {
  const paint = painterFor(io.stderr);
  io.stderr.write(
    `${sectionHeading(emojiTitle(EMOJI.passphrase, SETUP_MESSAGES.passphraseTitle), paint)}${paint(SETUP_MESSAGES.passphraseExplanation[origin], 'muted')}`,
  );
  return await retryEntry(
    () =>
      readConfirmed(
        io,
        { ...SETUP_MESSAGES.passphraseRequest, maxBytes: PASSPHRASE_MAX_LENGTH },
        assertValidPassphrase,
      ),
    io,
  );
}
