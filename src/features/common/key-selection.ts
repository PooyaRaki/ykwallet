import { type Hex, isAddressEqual } from 'viem';
import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { sectionHeading } from '#src/terminal/layout.ts';
import type { Paint } from '#src/terminal/style.types.ts';
import { toPrintable } from '#src/shared/text/printable.ts';
import { readVisibleLine } from '#src/terminal/tty-input.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { YUBIKEY_MESSAGES } from '#src/device/yubikey.messages.ts';
import { listChoiceSchema } from '#src/terminal/terminal.schemas.ts';
import { TERMINAL_MESSAGES } from '#src/terminal/terminal.messages.ts';
import { COMMON_MESSAGES } from '#src/features/common/common.messages.ts';
import type { PromptIo, TextOutput } from '#src/terminal/terminal.types.ts';
import type { DiscoveredYubiKey, SelectableYubiKey } from '#src/device/yubikey.types.ts';

/**
 * Formats one line of the key list. The reader name and failure reason come from PC/SC and the card, so they are
 * made printable before they are painted.
 *
 * @param {DiscoveredYubiKey<SelectableYubiKey>} key - The key to describe.
 * @param {string} marker - The list number, or `*` for the key chosen by `--signer`.
 * @param {Paint} paint - Colours the address, and the whole line of an unavailable key.
 *
 * @returns {string} One indented line, without a trailing newline.
 */
function formatKey(key: DiscoveredYubiKey<SelectableYubiKey>, marker: string, paint: Paint): string {
  const reader = toPrintable(key.readerName);
  if (!key.available) {
    return paint(
      `  -) ${EMOJI.unavailable} ${COMMON_MESSAGES.unavailable(toPrintable(key.reason))}  (${reader})`,
      'muted',
    );
  }
  const slot = key.address === undefined ? COMMON_MESSAGES.emptySlot : paint(key.address, 'value');
  return `  ${marker}) ${EMOJI.card} ${COMMON_MESSAGES.keyDetails(key.serial, formatVersion(key.firmwareVersion))}  ${slot}  (${reader})`;
}

/**
 * Prints the numbered list of discovered keys; only available keys get a number.
 *
 * @param {readonly DiscoveredYubiKey<SelectableYubiKey>[]} keys - Every discovered key, usable or not.
 * @param {TextOutput} stderr - Where the list is printed.
 */
function printKeyList(keys: readonly DiscoveredYubiKey<SelectableYubiKey>[], stderr: TextOutput): void {
  const paint = painterFor(stderr);
  let number = 0;
  const lines = keys.map((key) => {
    if (key.available) {
      number += 1;
    }
    return formatKey(key, String(number), paint);
  });
  stderr.write(`${sectionHeading(`${EMOJI.search} ${COMMON_MESSAGES.discoveredTitle}`, paint)}${lines.join('\n')}\n`);
}

/**
 * Picks the key whose address equals `--signer`.
 *
 * @param {readonly DiscoveredYubiKey<K>[]} keys - Every discovered key, printed when nothing matches.
 * @param {readonly K[]} available - The usable keys to search; keys without an address never match.
 * @param {Hex} signer - The `--signer` address.
 * @param {TextOutput} stderr - Where the chosen key (or the key list) is printed.
 *
 * @returns {K} The matching key.
 * @throws {Error} If no key matches.
 */
function pickBySigner<K extends SelectableYubiKey>(
  keys: readonly DiscoveredYubiKey<K>[],
  available: readonly K[],
  signer: Hex,
  stderr: TextOutput,
): K {
  const match = available.find((key) => key.address !== undefined && isAddressEqual(key.address, signer));
  if (match === undefined) {
    printKeyList(keys, stderr);
    throw new Error(COMMON_MESSAGES.signerNotFound(signer));
  }
  const paint = painterFor(stderr);
  stderr.write(
    `${sectionHeading(`${EMOJI.card} ${COMMON_MESSAGES.usingTitle}`, paint)}${formatKey(match, '*', paint)}\n`,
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
function assertUniqueIdentities<K extends SelectableYubiKey>(
  keys: readonly DiscoveredYubiKey<K>[],
  available: readonly K[],
  stderr: TextOutput,
): void {
  const serials = new Set(available.map((key) => key.serial));
  const addresses = available.flatMap((key) => (key.address === undefined ? [] : [key.address.toLowerCase()]));
  if (serials.size !== available.length || new Set(addresses).size !== addresses.length) {
    printKeyList(keys, stderr);
    throw new Error(COMMON_MESSAGES.duplicateIdentity);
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
async function pickInteractively<K extends SelectableYubiKey>(available: readonly K[], io: PromptIo): Promise<K> {
  const [only] = available;
  if (only !== undefined && available.length === 1) {
    const answer = await readVisibleLine(io.terminal, io.stderr, {
      prompt: COMMON_MESSAGES.singleKeyPrompt(TERMINAL_MESSAGES.yesNoHint(false)),
      label: COMMON_MESSAGES.keyChoiceLabel,
      validAnswers: TERMINAL_MESSAGES.yesNoAnswers,
    });
    if (answer.toLowerCase() !== TERMINAL_MESSAGES.yes) {
      throw new Error(COMMON_MESSAGES.noKeySelected);
    }
    return only;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: COMMON_MESSAGES.selectKeyPrompt(available.length),
    label: COMMON_MESSAGES.keyChoiceLabel,
    validAnswers: Array.from({ length: available.length }, (_, position) => String(position + 1)),
  });
  return parseWith(listChoiceSchema(available), answer, COMMON_MESSAGES.keyChoiceLabel);
}

/**
 * Chooses the signing key before any PIN prompt: the one matching `--signer`, or the user's pick from a numbered
 * list (a single key must be confirmed with `y`).
 *
 * @param {readonly DiscoveredYubiKey<K>[]} keys - Every discovered key, usable or not.
 * @param {Hex | undefined} signer - The `--signer` address, or `undefined` to ask the user.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<K>} The chosen key.
 * @throws {Error} If no key is usable (naming the card policy when it refused a card), two usable keys share a serial or address, `--signer` matches no key, or the
 * user declines.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function selectYubiKey<K extends SelectableYubiKey>(
  keys: readonly DiscoveredYubiKey<K>[],
  signer: Hex | undefined,
  io: PromptIo,
): Promise<K> {
  const available = keys.filter((key): key is K => key.available);
  if (available.length === 0) {
    printKeyList(keys, io.stderr);
    const refused = keys.some((key) => !key.available && key.refused === true);
    throw new Error(refused ? COMMON_MESSAGES.noCompliantKey : YUBIKEY_MESSAGES.noUsable);
  }
  assertUniqueIdentities(keys, available, io.stderr);
  if (signer !== undefined) {
    return pickBySigner(keys, available, signer, io.stderr);
  }
  printKeyList(keys, io.stderr);
  return await pickInteractively(available, io);
}
