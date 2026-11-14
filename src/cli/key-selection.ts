import { type Hex, isAddressEqual } from 'viem';
import { keyChoiceSchema } from './cli.schemas.ts';
import { readVisibleLine } from './tty-input.ts';
import { parseWith } from '../utils/validation.ts';
import type { RawTerminal } from './raw-terminal.ts';
import { toPrintable } from '../utils/printable.ts';
import { formatFirmware } from '../openpgp/firmware.ts';
import { NO_USABLE_MESSAGE } from '../yubikey/yubikey.constants.ts';
import type { TextOutput } from '../types/cli.types.ts';
import { DUPLICATE_IDENTITY_MESSAGE, YES_NO_ANSWERS } from './cli.constants.ts';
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
 * @returns The matching key (addresses are unique, see {@link assertUniqueIdentities}).
 * @throws If no key matches.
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
 * @param keys - Discovered keys, for the list printed on refusal.
 * @param available - The usable ones.
 * @param stderr - Output.
 * @throws If a serial or an address repeats.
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
 * @throws If no key is usable, two usable keys share a serial or address, `--signer` matches no key, or the user
 * declines or cancels.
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
  assertUniqueIdentities(keys, available, io.stderr);
  if (signer !== undefined) {
    return pickBySigner(keys, available, signer, io.stderr);
  }
  printKeyList(keys, io.stderr);
  return await pickInteractively(available, io);
}
