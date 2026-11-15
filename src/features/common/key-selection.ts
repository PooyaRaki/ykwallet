import { type Hex, isAddressEqual } from 'viem';
import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { formatFirmware } from '#src/device/firmware.ts';
import { sectionHeading } from '#src/terminal/layout.ts';
import type { Paint } from '#src/terminal/style.types.ts';
import { toPrintable } from '#src/shared/text/printable.ts';
import { readVisibleLine } from '#src/terminal/tty-input.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { NO_USABLE_MESSAGE } from '#src/device/yubikey.constants.ts';
import { YES_NO_ANSWERS } from '#src/terminal/terminal.constants.ts';
import { listChoiceSchema } from '#src/terminal/terminal.schemas.ts';
import type { PromptIo, TextOutput } from '#src/terminal/terminal.types.ts';
import { DUPLICATE_IDENTITY_MESSAGE } from '#src/features/common/common.constants.ts';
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
    return paint(`  -) ${EMOJI.unavailable} unavailable: ${toPrintable(key.reason)}  (${reader})`, 'muted');
  }
  const slot = key.address === undefined ? 'empty signature slot' : paint(key.address, 'value');
  return `  ${marker}) ${EMOJI.card} serial ${key.serial}  firmware ${formatFirmware(key.firmwareVersion)}  ${slot}  (${reader})`;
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
  stderr.write(`${sectionHeading(`${EMOJI.search} Discovered YubiKeys`, paint)}${lines.join('\n')}\n`);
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
    throw new Error(`No discovered YubiKey has the signer address ${signer}`);
  }
  const paint = painterFor(stderr);
  stderr.write(`${sectionHeading(`${EMOJI.card} Using YubiKey`, paint)}${formatKey(match, '*', paint)}\n`);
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
    throw new Error(DUPLICATE_IDENTITY_MESSAGE);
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
      prompt: 'Use this YubiKey? [y/N]: ',
      label: 'YubiKey choice',
      validAnswers: YES_NO_ANSWERS,
    });
    if (answer !== 'y' && answer !== 'Y') {
      throw new Error('No YubiKey selected');
    }
    return only;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: `Select a YubiKey [1-${available.length}]: `,
    label: 'YubiKey choice',
    validAnswers: Array.from({ length: available.length }, (_, position) => String(position + 1)),
  });
  return parseWith(listChoiceSchema(available), answer, 'YubiKey choice');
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
 * @throws {Error} If no key is usable, two usable keys share a serial or address, `--signer` matches no key, or the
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
    throw new Error(NO_USABLE_MESSAGE);
  }
  assertUniqueIdentities(keys, available, io.stderr);
  if (signer !== undefined) {
    return pickBySigner(keys, available, signer, io.stderr);
  }
  printKeyList(keys, io.stderr);
  return await pickInteractively(available, io);
}
