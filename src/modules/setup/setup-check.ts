import { publicKeyToAddress } from 'viem/accounts';
import { type Address, isAddressEqual } from 'viem';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { readCardInfo } from '#src/core/card/card-info.ts';
import type { CardInfo } from '#src/core/card/card.types.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { evaluateCardPolicy } from '#src/core/card/card-policy.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { readSignaturePublicKey } from '#src/core/openpgp/openpgp-commands.ts';
import type { KeyOrigin, SetupCheck, SettingsPlan } from '#src/modules/setup/setup.types.ts';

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
  if (settings.setPinOnce && info.pinValidForMultipleSignatures) {
    return SETUP_MESSAGES.writeStep.pinOnce.name;
  }
  return undefined;
}

/**
 * Checks the card after the write: the key in the signature slot must be the generated one. Then it reads the card
 * info back to name a chosen setting that is not on, and to list what `ykwallet safe sign` will still refuse. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open session, OpenPGP selected).
 * @param {Address} expected - The address of the key setup put on the card.
 * @param {SettingsPlan} settings - The settings this run switched on.
 * @param {KeyOrigin} origin - Where the key was made; picks the mismatch message.
 *
 * @returns {Promise<SetupCheck>} The first chosen setting that reads back off (if any), and the `ykwallet safe sign` policy
 * violations the card has now.
 * @throws {Error} `SETUP_MESSAGES.keyMismatch[origin]` if the card's key has another address; any read failure.
 */
export async function checkSetup(
  transmit: Transmit,
  expected: Address,
  settings: SettingsPlan,
  origin: KeyOrigin,
): Promise<SetupCheck> {
  const publicKey = await readSignaturePublicKey(transmit);
  if (!isAddressEqual(publicKeyToAddress(bufferToHex(publicKey)), expected)) {
    throw new Error(SETUP_MESSAGES.keyMismatch[origin]);
  }
  const info = await readCardInfo(transmit);
  return { settingOff: firstSettingOff(info, settings), policyGaps: evaluateCardPolicy(info) };
}
