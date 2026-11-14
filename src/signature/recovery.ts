import { RECOVERY_IDS } from './signature.constants.ts';
import { type Hex, isAddressEqual, recoverAddress } from 'viem';
import type { SignatureScalars } from '../types/signature.types.ts';

/**
 * Builds the 65-byte r‖s‖v signatures for every possible recovery id.
 *
 * @param scalars - Signature scalars.
 * @returns One candidate signature per `v` value.
 */
function buildCandidates(scalars: SignatureScalars): Hex[] {
  return RECOVERY_IDS.map((recoveryId): Hex => `0x${scalars.r}${scalars.s}${recoveryId}`);
}

/**
 * Checks whether a signature over `hash` recovers to `signer`.
 *
 * @param hash - Signed hash.
 * @param signature - Candidate 65-byte signature.
 * @param signer - Expected signer address.
 * @returns True if the recovered address matches.
 */
async function recoversTo(hash: Hex, signature: Hex, signer: Hex): Promise<boolean> {
  return isAddressEqual(await recoverAddress({ hash, signature }), signer);
}

/**
 * Picks the recovery id that makes the signature recover to `signer`.
 *
 * @param hash - Signed hash.
 * @param scalars - Signature scalars.
 * @param signer - Expected signer address.
 * @returns The 65-byte Ethereum signature (r‖s‖v, v = 27/28).
 * @throws If no recovery id yields `signer`.
 */
export async function toRecoverableSignature(hash: Hex, scalars: SignatureScalars, signer: Hex): Promise<Hex> {
  const candidates = buildCandidates(scalars);
  const matches = await Promise.all(candidates.map((candidate) => recoversTo(hash, candidate, signer)));
  const signature = candidates.find((_candidate, index) => matches[index] === true);
  if (signature === undefined) {
    throw new Error('Signature does not recover to the YubiKey address');
  }
  return signature;
}
