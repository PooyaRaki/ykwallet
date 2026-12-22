import { isAddressEqual } from 'viem';
import { publicKeyToAddress } from 'viem/accounts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { readCardInfo } from '#src/core/card/card-info.ts';
import type { CardInfo } from '#src/core/card/card.types.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { readPublicKey } from '#src/core/openpgp/openpgp-commands.ts';
import type { KeyOrigin, ExpectedKeys } from '#src/modules/setup/setup.types.ts';

/**
 * Finds the first security setting that is not on.
 *
 * @param {CardInfo} info - What the card reports after the write.
 *
 * @returns {string | undefined} The setting's step name (e.g. `touch policy`), or `undefined` when all are on.
 */
function firstSettingOff(info: CardInfo): string | undefined {
  const { kdf, touch, authTouch, pinOnce } = SETUP_MESSAGES.writeStep;
  if (info.kdf.kind === 'none') {
    return kdf.name;
  }
  if (info.signatureTouchPolicy !== 'fixed') {
    return touch.name;
  }
  if (info.authenticationTouchPolicy !== 'fixed') {
    return authTouch.name;
  }
  return info.pinValidForMultipleSignatures ? pinOnce.name : undefined;
}

/**
 * Checks the card after the write: the key in each slot must be the one setup put there, and every security setting must
 * read back as on, whatever this run wrote. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open session, OpenPGP selected).
 * @param {ExpectedKeys} expected - The Ethereum address and the Bitcoin public key setup put on the card.
 * @param {KeyOrigin} origin - Where the key was made; picks the mismatch message.
 *
 * @throws {Error} `SETUP_MESSAGES.keyMismatch[origin]` if either key on the card is another one;
 * `SETUP_MESSAGES.settingNotOn` naming the first setting that is off; any read failure.
 */
export async function checkSetup(transmit: Transmit, expected: ExpectedKeys, origin: KeyOrigin): Promise<void> {
  const ethereum = await readPublicKey(transmit, 'signature');
  const bitcoin = await readPublicKey(transmit, 'authentication');
  if (
    !(isAddressEqual(publicKeyToAddress(bufferToHex(ethereum)), expected.ethereum) && bitcoin.equals(expected.bitcoin))
  ) {
    throw new Error(SETUP_MESSAGES.keyMismatch[origin]);
  }
  const settingOff = firstSettingOff(await readCardInfo(transmit));
  if (settingOff !== undefined) {
    throw new Error(SETUP_MESSAGES.settingNotOn(settingOff));
  }
}
