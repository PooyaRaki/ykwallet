import { type Hex, isAddressEqual } from 'viem';
import { listChoiceSchema } from '#src/cli/cli.schemas.ts';
import { readVisibleLine } from '#src/cli/tty-input.ts';
import { parseWith } from '#src/utils/validation/validation.ts';
import { toPrintable } from '#src/utils/text/printable.ts';
import { formatFirmware } from '#src/yubikey/firmware.ts';
import { NO_USABLE_MESSAGE } from '#src/yubikey/yubikey.constants.ts';
import type { TextOutput, PromptIo } from '#src/types/cli.types.ts';
import { DUPLICATE_IDENTITY_MESSAGE, YES_NO_ANSWERS } from '#src/cli/cli.constants.ts';
import type { AvailableYubiKey, DiscoveredYubiKey } from '#src/types/yubikey.types.ts';

/**
 * Formats one line of the key list. The reader name and failure reason come from PC/SC and the card, so they are
 * made printable.
 *
 * @param {DiscoveredYubiKey} key - The key to describe.
 * @param {string} marker - The list number, or `*` for the key chosen by `--signer`.
 *
 * @returns {string} One indented line, without a trailing newline.
 */
function formatKey(key: DiscoveredYubiKey, marker: string): string {
  return key.available
    ? `  ${marker}) serial ${key.serial}  firmware ${formatFirmware(key.firmwareVersion)}  ${key.address}  (${toPrintable(key.readerName)})`
    : `  -) unavailable: ${toPrintable(key.reason)}  (${toPrintable(key.readerName)})`;
}

/**
 * Prints the numbered list of discovered keys; only available keys get a number.
 *
 * @param {readonly DiscoveredYubiKey[]} keys - Every discovered key, usable or not.
 * @param {TextOutput} stderr - Where the list is printed.
 */
function printKeyList(keys: readonly DiscoveredYubiKey[], stderr: TextOutput): void {
  let number = 0;
  const lines = keys.map((key) => {
    if (key.available) {
      number += 1;
    }
    return formatKey(key, String(number));
  });
  stderr.write(`Discovered YubiKeys:\n${lines.join('\n')}\n`);
}

/**
 * Picks the key whose address equals `--signer`.
 *
 * @param {readonly DiscoveredYubiKey[]} keys - Every discovered key, printed when nothing matches.
 * @param {readonly AvailableYubiKey[]} available - The usable keys to search.
 * @param {Hex} signer - The `--signer` address.
 * @param {TextOutput} stderr - Where the chosen key (or the key list) is printed.
 *
 * @returns {AvailableYubiKey} The matching key.
 * @throws {Error} If no key matches.
 */
function pickBySigner(
  keys: readonly DiscoveredYubiKey[],
  available: readonly AvailableYubiKey[],
  signer: Hex,
  stderr: TextOutput,
): AvailableYubiKey {
  const match = available.find((key) => isAddressEqual(key.address, signer));
  if (match === undefined) {
    printKeyList(keys, stderr);
    throw new Error(`No discovered YubiKey has the signer address ${signer}`);
  }
  stderr.write(`Using YubiKey:\n${formatKey(match, '*')}\n`);
  return match;
}

/**
 * Refuses when two usable keys report the same serial or address. Real YubiKeys never do, so this points to a
 * counterfeit device replaying another key's public identity.
 *
 * @param {readonly DiscoveredYubiKey[]} keys - Every discovered key, printed on refusal.
 * @param {readonly AvailableYubiKey[]} available - The usable keys to compare.
 * @param {TextOutput} stderr - Where the key list is printed on refusal.
 *
 * @throws {Error} If a serial or an address repeats.
 */
function assertUniqueIdentities(
  keys: readonly DiscoveredYubiKey[],
  available: readonly AvailableYubiKey[],
  stderr: TextOutput,
): void {
  const serials = new Set(available.map((key) => key.serial));
  const addresses = new Set(available.map((key) => key.address.toLowerCase()));
  if (serials.size !== available.length || addresses.size !== available.length) {
    printKeyList(keys, stderr);
    throw new Error(DUPLICATE_IDENTITY_MESSAGE);
  }
}

/**
 * Asks the user to pick a key from the printed list (or to confirm the only one).
 *
 * @param {readonly AvailableYubiKey[]} available - The usable keys, in list order; at least one.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<AvailableYubiKey>} The chosen key.
 * @throws {Error} If the user declines or types an invalid number.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function pickInteractively(available: readonly AvailableYubiKey[], io: PromptIo): Promise<AvailableYubiKey> {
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
 * @param {readonly DiscoveredYubiKey[]} keys - Every discovered key, usable or not.
 * @param {Hex | undefined} signer - The `--signer` address, or `undefined` to ask the user.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<AvailableYubiKey>} The key to sign with.
 * @throws {Error} If no key is usable, two usable keys share a serial or address, `--signer` matches no key, or the
 * user declines.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function selectYubiKey(
  keys: readonly DiscoveredYubiKey[],
  signer: Hex | undefined,
  io: PromptIo,
): Promise<AvailableYubiKey> {
  const available = keys.filter((key): key is AvailableYubiKey => key.available);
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
