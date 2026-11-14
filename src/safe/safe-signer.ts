import type { Hex } from 'viem';
import { publicKeyToAddress } from 'viem/accounts';
import type { Transmit } from '../types/apdu.types.ts';
import { parseRawSignature } from '../signature/ecdsa.ts';
import { bufferToHex, hexToBuffer } from '../utils/hex.ts';
import type { SignedHash } from '../types/signature.types.ts';
import { toRecoverableSignature } from '../signature/recovery.ts';
import { readCardInfo } from '../openpgp/card-info.ts';
import type { SignSafeTxHashRequest } from '../types/safe.types.ts';
import {
  selectOpenPgp,
  verifySigningPin,
  readSignaturePublicKey,
  computeDigitalSignature,
} from '../openpgp/openpgp.commands.ts';

/**
 * Selects the OpenPGP application and derives the Ethereum address of its signature key.
 *
 * @param transmit - Card transport.
 * @returns The signer address.
 */
async function readSignerAddress(transmit: Transmit): Promise<Hex> {
  await selectOpenPgp(transmit);
  const publicKey = await readSignaturePublicKey(transmit);
  return publicKeyToAddress(bufferToHex(publicKey));
}

/**
 * Signs a Safe safeTxHash with the YubiKey's OpenPGP signature key.
 *
 * @param request - Card transport, hash, PIN and progress observer.
 * @returns The signer address and a 65-byte signature (r‖s‖v, v = 27/28) that Safe accepts for that owner.
 * @throws If any card command fails or the signature does not recover to the card's address.
 */
export async function signSafeTxHash(request: SignSafeTxHashRequest): Promise<SignedHash> {
  const { transmit, hash, pin, observer } = request;

  const signer = await readSignerAddress(transmit);
  observer.onSignerResolved(signer, hash);

  const { kdf } = await readCardInfo(transmit);
  const pinBytes = Buffer.from(pin, 'utf8');
  try {
    await verifySigningPin(transmit, pinBytes, kdf);
  } finally {
    pinBytes.fill(0);
  }
  observer.onAwaitingTouch();
  const rawSignature = await computeDigitalSignature(transmit, hexToBuffer(hash));

  const signature = await toRecoverableSignature(hash, parseRawSignature(rawSignature), signer);
  return { signer, signature };
}
