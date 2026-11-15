import { isAddressEqual, type Address } from 'viem';
import { publicKeyToAddress } from 'viem/accounts';
import { readSignaturePublicKey } from '#src/openpgp/openpgp.commands.ts';
import { KEY_MISMATCH_MESSAGE, SETTING_NOT_ON_SUFFIX, WRITE_STEP } from '#src/setup/setup.constants.ts';
import { bufferToHex } from '#src/utils/encoding/hex.ts';
import { readCardInfo } from '#src/yubikey/card-info.ts';
import type { Transmit } from '#src/types/apdu.types.ts';
import type { SettingsPlan } from '#src/types/setup.types.ts';

/**
 * Refuses a chosen setting that does not read back as on.
 *
 * @param {boolean} isOk - `true` when the setting was not chosen, or reads back as on.
 * @param {string} name - The setting's name, for the error.
 *
 * @throws {Error} "<name> is not on after writing it" when `isOk` is `false`.
 */
function assertSettingOn(isOk: boolean, name: string): void {
  if (!isOk) {
    throw new Error(`The ${name} ${SETTING_NOT_ON_SUFFIX}`);
  }
}

/**
 * Checks the card after the write: the key in the signature slot must be the generated one, and every chosen setting
 * must read back as on. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open session, OpenPGP selected).
 * @param {Address} expected - The address of the generated key.
 * @param {SettingsPlan} settings - The settings this run switched on.
 *
 * @throws {Error} `KEY_MISMATCH_MESSAGE` if the card's key has another address; an error naming the setting if a
 * chosen one is off; any read failure.
 */
export async function checkSetup(transmit: Transmit, expected: Address, settings: SettingsPlan): Promise<void> {
  const publicKey = await readSignaturePublicKey(transmit);
  if (!isAddressEqual(publicKeyToAddress(bufferToHex(publicKey)), expected)) {
    throw new Error(KEY_MISMATCH_MESSAGE);
  }
  const info = await readCardInfo(transmit);
  assertSettingOn(!settings.enableKdf || info.kdf.kind !== 'none', WRITE_STEP.kdf.name);
  assertSettingOn(!settings.setTouchFixed || info.signatureTouchPolicy === 'fixed', WRITE_STEP.touch.name);
  assertSettingOn(!settings.setPinOnce || !info.pinValidForMultipleSignatures, WRITE_STEP.pinOnce.name);
}
