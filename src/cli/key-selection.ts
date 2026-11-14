import { type Hex, isAddressEqual } from 'viem';
import { keyChoiceSchema } from './cli.schemas.ts';
import { readVisibleLine } from './tty-input.ts';
import { parseWith } from '../utils/validation.ts';
import type { RawTerminal } from './raw-terminal.ts';
import { toPrintable } from '../utils/printable.ts';
import { formatFirmware } from '../openpgp/firmware.ts';
import { NO_USABLE_MESSAGE } from '../yubikey/yubikey.constants.ts';
import type { TextOutput } from '../types/cli.types.ts';
import type { AvailableYubiKey, DiscoveredYubiKey } from '../types/yubikey.types.ts';

/** Terminal streams used for the selection. */
interface SelectionIo {
  readonly terminal: RawTerminal;
  readonly stderr: TextOutput;
}

/**
 * Formats one line of the key list. The reader name and failure reason come from PC/SC and the card, so they are
 * made printable.
 *
 * @param key - Discovered key.
 * @param marker - Number (or marker) shown before an available key.
 * @returns The line, without a newline.
 */
function formatKey(key: DiscoveredYubiKey, marker: string): string {
  return key.available
    ? `  ${marker}) serial ${key.serial}  firmware ${formatFirmware(key.firmwareVersion)}  ${key.address}  (${toPrintable(key.readerName)})`
    : `  -) unavailable: ${toPrintable(key.reason)}  (${toPrintable(key.readerName)})`;
}

/**
 * Prints the numbered list of discovered keys; only available keys get a number.
 *
 * @param keys - Discovered keys.
 * @param stderr - Output.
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
 * @param keys - Discovered keys.
 * @param available - The usable ones.
 * @param signer - Address given with `--signer`.
 * @param stderr - Output.
 * @returns The single matching key.
 * @throws If no key or several keys match.
 */
function pickBySigner(
  keys: readonly DiscoveredYubiKey[],
  available: readonly AvailableYubiKey[],
  signer: Hex,
  stderr: TextOutput,
): AvailableYubiKey {
  const matches = available.filter((key) => isAddressEqual(key.address, signer));
  const [match] = matches;
  if (match === undefined) {
    printKeyList(keys, stderr);
    throw new Error(`No discovered YubiKey has the signer address ${signer}`);
  }
  if (matches.length > 1) {
    throw new Error(
      `${matches.length} discovered YubiKeys have the signer address ${signer}; connect only one of them`,
    );
  }
  stderr.write(`Using YubiKey:\n${formatKey(match, '*')}\n`);
  return match;
}

/**
 * Asks the user to pick a key from the printed list (or to confirm the only one).
 *
 * @param available - The usable keys, in list order; at least one.
 * @param io - Terminal streams.
 * @returns The chosen key.
 * @throws If the user declines, types an invalid number, or cancels.
 */
async function pickInteractively(available: readonly AvailableYubiKey[], io: SelectionIo): Promise<AvailableYubiKey> {
  const [only] = available;
  if (only !== undefined && available.length === 1) {
    const answer = await readVisibleLine(io.terminal, io.stderr, {
      prompt: 'Use this YubiKey? [y/N]: ',
      label: 'YubiKey choice',
    });
    if (answer !== 'y' && answer !== 'Y') {
      throw new Error('No YubiKey selected');
    }
    return only;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: `Select a YubiKey [1-${available.length}]: `,
    label: 'YubiKey choice',
  });
  const index = parseWith(keyChoiceSchema(available.length), answer, 'YubiKey choice');
  return available[index] as AvailableYubiKey;
}

/**
 * Chooses the signing key before any PIN prompt: the one matching `--signer`, or the user's pick from a numbered
 * list (a single key must be confirmed with `y`).
 *
 * @param keys - Discovered keys (available and unavailable).
 * @param signer - Address given with `--signer`, if any.
 * @param io - Terminal streams (prompts and the list go to stderr).
 * @returns The chosen key.
 * @throws If no key is usable, `--signer` does not match exactly one key, or the user declines or cancels.
 */
export async function selectYubiKey(
  keys: readonly DiscoveredYubiKey[],
  signer: Hex | undefined,
  io: SelectionIo,
): Promise<AvailableYubiKey> {
  const available = keys.filter((key): key is AvailableYubiKey => key.available);
  if (available.length === 0) {
    printKeyList(keys, io.stderr);
    throw new Error(NO_USABLE_MESSAGE);
  }
  if (signer !== undefined) {
    return pickBySigner(keys, available, signer, io.stderr);
  }
  printKeyList(keys, io.stderr);
  return await pickInteractively(available, io);
}
