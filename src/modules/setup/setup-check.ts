import { isAddressEqual } from 'viem';
import { publicKeyToAddress } from 'viem/accounts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { readCardInfo } from '#src/core/card/card-info.ts';
import type { CardInfo } from '#src/core/card/card.types.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { readPublicKey } from '#src/core/openpgp/openpgp-commands.ts';
import { firmwareViolation, bitcoinSettingViolations } from '#src/core/card/card-policy.ts';
import type { KeyOrigin, SetupCheck, ExpectedKeys, SettingsPlan } from '#src/modules/setup/setup.types.ts';

/**
 * Finds the first chosen setting that does not read back as on.
 *
 * @param {CardInfo} info - What the card reports after the write.
 * @param {SettingsPlan} settings - The settings this run switched on.
 *
 * @returns {string | undefined} The setting's step name (e.g. `touch policy`), or `undefined` when all are on.
 */
function firstSettingOff(info: CardInfo, settings: SettingsPlan): string | undefined {
  if (settings.enableKdf && info.kdf.kind === 'none') {
    return SETUP_MESSAGES.writeStep.kdf.name;
  }
  if (settings.setTouchFixed && info.signatureTouchPolicy !== 'fixed') {
    return SETUP_MESSAGES.writeStep.touch.name;
  }
  if (settings.setTouchFixed && info.authenticationTouchPolicy !== 'fixed') {
    return SETUP_MESSAGES.writeStep.authTouch.name;
  }
  if (settings.setPinOnce && info.pinValidForMultipleSignatures) {
    return SETUP_MESSAGES.writeStep.pinOnce.name;
  }
  return undefined;
}

/**
 * Lists what the signing commands will still refuse on this card: old firmware, then the settings of both keys.
 *
 * @param {CardInfo} info - What the card reports after the write.
 *
 * @returns {readonly string[]} The policy violations, possibly none.
 */
function policyGaps(info: CardInfo): readonly string[] {
  const firmware = firmwareViolation(info);
  const settings = bitcoinSettingViolations(info);
  return firmware === undefined ? settings : [firmware, ...settings];
}

/**
 * Checks the card after the write: the key in each slot must be the one setup put there. Then it reads the card info
 * back to name a chosen setting that is not on, and to list what the signing commands will still refuse. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open session, OpenPGP selected).
 * @param {ExpectedKeys} expected - The Ethereum address and the Bitcoin public key setup put on the card.
 * @param {SettingsPlan} settings - The settings this run switched on.
 * @param {KeyOrigin} origin - Where the key was made; picks the mismatch message.
 *
 * @returns {Promise<SetupCheck>} The first chosen setting that reads back off (if any), and the signing policy
 * violations the card has now.
 * @throws {Error} `SETUP_MESSAGES.keyMismatch[origin]` if either key on the card is another one; any read failure.
 */
export async function checkSetup(
  transmit: Transmit,
  expected: ExpectedKeys,
  settings: SettingsPlan,
  origin: KeyOrigin,
): Promise<SetupCheck> {
  const ethereum = await readPublicKey(transmit, 'signature');
  const bitcoin = await readPublicKey(transmit, 'authentication');
  if (
    !(isAddressEqual(publicKeyToAddress(bufferToHex(ethereum)), expected.ethereum) && bitcoin.equals(expected.bitcoin))
  ) {
    throw new Error(SETUP_MESSAGES.keyMismatch[origin]);
  }
  const info = await readCardInfo(transmit);
  return { settingOff: firstSettingOff(info, settings), policyGaps: policyGaps(info) };
}
