import { painterFor } from '#src/core/terminal/painter.ts';
import { toPrintable } from '#src/shared/text/printable.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { emojiTitle, sectionHeading } from '#src/core/terminal/layout.ts';
import { listChoiceSchema } from '#src/core/terminal/terminal.schemas.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import type { Paint, PromptIo, TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { ChoosableYubiKey, DiscoveredYubiKey } from '#src/core/yubikey/yubikey.types.ts';

/**
 * Formats one line of the key list. The reader name and failure reason come from PC/SC and the card, so they are
 * made printable before they are painted. It says whether the card holds a key but never shows its address, so the screen does not reveal it: the serial tells keys apart.
 *
 * @param {DiscoveredYubiKey<ChoosableYubiKey>} key - The key to describe.
 * @param {string} marker - The list number, or `*` for the key chosen by `--signer`.
 * @param {Paint} paint - Colours the whole line of an unavailable key.
 *
 * @returns {string} One indented line, without a trailing newline.
 */
function formatKey(key: DiscoveredYubiKey<ChoosableYubiKey>, marker: string, paint: Paint): string {
  const reader = toPrintable(key.readerName);
  if (!key.available) {
    return paint(
      `  -) ${EMOJI.unavailable} ${YUBIKEY_MESSAGES.unavailable(toPrintable(key.reason))}  (${reader})`,
      'muted',
    );
  }
  const slot = key.address === undefined ? YUBIKEY_MESSAGES.emptySlotLabel : YUBIKEY_MESSAGES.keyOnCardLabel;
  return `  ${marker}) ${EMOJI.card} ${YUBIKEY_MESSAGES.keyDetails(key.serial, formatVersion(key.firmwareVersion))}  ${slot}  (${reader})`;
}

/**
 * Prints the numbered list of discovered keys; only available keys get a number.
 *
 * @param {readonly DiscoveredYubiKey<ChoosableYubiKey>[]} keys - Every discovered key, usable or not.
 * @param {TextOutput} stderr - Where the list is printed.
 */
function printKeyList(keys: readonly DiscoveredYubiKey<ChoosableYubiKey>[], stderr: TextOutput): void {
  const paint = painterFor(stderr);
  let number = 0;
  const lines = keys.map((key) => {
    if (key.available) {
      number += 1;
    }
    return formatKey(key, String(number), paint);
  });
  stderr.write(
    `${sectionHeading(emojiTitle(EMOJI.search, YUBIKEY_MESSAGES.discoveredTitle), paint)}${lines.join('\n')}\n`,
  );
}

/**
 * Picks the key whose address equals `--signer`.
 *
 * @param {readonly DiscoveredYubiKey<K>[]} keys - Every discovered key, printed when nothing matches.
 * @param {readonly K[]} available - The usable keys to search; keys without an address never match.
 * @param {string} signer - The `--signer` address.
 * @param {TextOutput} stderr - Where the chosen key (or the key list) is printed.
 *
 * @returns {K} The matching key.
 * @throws {Error} If no key matches.
 */
function pickBySigner<K extends ChoosableYubiKey>(
  keys: readonly DiscoveredYubiKey<K>[],
  available: readonly K[],
  signer: string,
  stderr: TextOutput,
): K {
  // Lower-cased string comparison: the same result as viem's isAddressEqual for hex addresses, and exact for bech32.
  const match = available.find((key) => key.address?.toLowerCase() === signer.toLowerCase());
  if (match === undefined) {
    printKeyList(keys, stderr);
    throw new Error(YUBIKEY_MESSAGES.signerNotFound(signer));
  }
  const paint = painterFor(stderr);
  stderr.write(
    `${sectionHeading(emojiTitle(EMOJI.card, YUBIKEY_MESSAGES.usingTitle), paint)}${formatKey(match, '*', paint)}\n`,
  );
  return match;
}

/**
 * Refuses when two usable keys report the same serial or address. Real YubiKeys never do, so this points to a
 * counterfeit device replaying another key's public identity.
 *
 * @param {readonly DiscoveredYubiKey<K>[]} keys - Every discovered key, printed on refusal.
 * @param {readonly K[]} available - The usable keys to compare; keys with an empty slot are compared by serial only.
 * @param {TextOutput} stderr - Where the key list is printed on refusal.
 *
 * @throws {Error} If a serial or an address repeats.
 */
function assertUniqueIdentities<K extends ChoosableYubiKey>(
  keys: readonly DiscoveredYubiKey<K>[],
  available: readonly K[],
  stderr: TextOutput,
): void {
  const serials = new Set(available.map((key) => key.serial));
  const addresses = available.flatMap((key) => (key.address === undefined ? [] : [key.address.toLowerCase()]));
  if (serials.size !== available.length || new Set(addresses).size !== addresses.length) {
    printKeyList(keys, stderr);
    throw new Error(YUBIKEY_MESSAGES.duplicateIdentity);
  }
}

/**
 * Asks the user to pick a key from the printed list (or to confirm the only one).
 *
 * @param {readonly K[]} available - The usable keys, in list order; at least one.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<K>} The chosen key.
 * @throws {Error} If the user declines or types an invalid number.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function pickInteractively<K extends ChoosableYubiKey>(available: readonly K[], io: PromptIo): Promise<K> {
  const [only] = available;
  if (only !== undefined && available.length === 1) {
    const answer = await readVisibleLine(io.terminal, io.stderr, {
      prompt: YUBIKEY_MESSAGES.singleKeyPrompt(TERMINAL_MESSAGES.yesNoHint(false)),
      label: YUBIKEY_MESSAGES.keyChoiceLabel,
      validAnswers: TERMINAL_MESSAGES.yesNoAnswers,
    });
    if (answer.toLowerCase() !== TERMINAL_MESSAGES.yes) {
      throw new Error(YUBIKEY_MESSAGES.noKeySelected);
    }
    return only;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: YUBIKEY_MESSAGES.selectKeyPrompt(available.length),
    label: YUBIKEY_MESSAGES.keyChoiceLabel,
    validAnswers: Array.from({ length: available.length }, (_, position) => String(position + 1)),
  });
  return parseWith(listChoiceSchema(available), answer, YUBIKEY_MESSAGES.keyChoiceLabel);
}

/**
 * Chooses the signing key before any PIN prompt: the one matching `--signer`, or the user's pick from a numbered
 * list (a single key must be confirmed with `y`).
 *
 * @param {readonly DiscoveredYubiKey<K>[]} keys - Every discovered key, usable or not.
 * @param {string | undefined} signer - The `--signer` address, or `undefined` to ask the user.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<K>} The chosen key.
 * @throws {Error} If no key is usable (naming the card policy when it refused a card), two usable keys share a serial or address, `--signer` matches no key, or the
 * user declines.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function selectYubiKey<K extends ChoosableYubiKey>(
  keys: readonly DiscoveredYubiKey<K>[],
  signer: string | undefined,
  io: PromptIo,
): Promise<K> {
  const available = keys.filter((key): key is K => key.available);
  if (available.length === 0) {
    printKeyList(keys, io.stderr);
    const isRefused = keys.some((key) => !key.available && key.refused === true);
    throw new Error(isRefused ? YUBIKEY_MESSAGES.noCompliantKey : YUBIKEY_MESSAGES.noUsable);
  }
  assertUniqueIdentities(keys, available, io.stderr);
  if (signer !== undefined) {
    return pickBySigner(keys, available, signer, io.stderr);
  }
  printKeyList(keys, io.stderr);
  return await pickInteractively(available, io);
}
