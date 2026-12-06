import { type Hex, isAddressEqual, recoverAddress } from 'viem';
import { RECOVERY_IDS } from '#src/protocol/signature/signature.constants.ts';
import type { SignatureScalars } from '#src/protocol/signature/signature.types.ts';
import { SIGNATURE_MESSAGES } from '#src/protocol/signature/signature.messages.ts';

/**
 * Builds the 65-byte r‖s‖v signatures for every possible recovery id.
 *
 * @param {SignatureScalars} scalars - `r` and `s` as hex digits.
 *
 * @returns {Hex[]} One candidate signature per recovery id.
 */
function buildCandidates(scalars: SignatureScalars): Hex[] {
  return RECOVERY_IDS.map((recoveryId): Hex => `0x${scalars.r}${scalars.s}${recoveryId}`);
}

/**
 * Checks whether a signature over `hash` recovers to `signer`.
 *
 * @param {Hex} hash - The signed 32-byte hash.
 * @param {Hex} signature - A 65-byte candidate signature.
 * @param {Hex} signer - The expected address.
 *
 * @returns {Promise<boolean>} `true` when the recovered address equals `signer`.
 */
async function recoversTo(hash: Hex, signature: Hex, signer: Hex): Promise<boolean> {
  return isAddressEqual(await recoverAddress({ hash, signature }), signer);
}

/**
 * Picks the recovery id that makes the signature recover to `signer`.
 *
 * @param {Hex} hash - The signed 32-byte hash.
 * @param {SignatureScalars} scalars - `r` and low-s `s` from the card.
 * @param {Hex} signer - The address the signature must recover to.
 *
 * @returns {Promise<Hex>} The 65-byte Ethereum signature (r‖s‖v, v = 27/28).
 * @throws {Error} If no recovery id yields `signer`.
 */
export async function toRecoverableSignature(hash: Hex, scalars: SignatureScalars, signer: Hex): Promise<Hex> {
  const candidates = buildCandidates(scalars);
  const matches = await Promise.all(candidates.map((candidate) => recoversTo(hash, candidate, signer)));
  const signature = candidates.find((_candidate, index) => matches[index] === true);
  if (signature === undefined) {
    throw new Error(SIGNATURE_MESSAGES.wrongSigner);
  }
  return signature;
}
