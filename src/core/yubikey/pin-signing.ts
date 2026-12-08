import type { Hex } from 'viem';
import { signWithCard } from '#src/core/card/card-signer.ts';
import type { PinSigningRequest } from '#src/core/yubikey/yubikey.types.ts';
import { announceTouch, readSigningPin } from '#src/core/yubikey/signing-prompts.ts';

/**
 * Signs a hash with the verified card: shows the PIN tries left, reads and verifies the user PIN, announces the touch
 * and checks the signature recovers to the card's address.
 *
 * @param {PinSigningRequest} request - The session, the verified identity, the hash and the prompt streams.
 *
 * @returns {Promise<Hex>} The 65-byte signature.
 * @throws {Error} If the PIN is refused, a card command fails, or the signature does not recover to the address.
 */
export async function signWithPin(request: PinSigningRequest): Promise<Hex> {
  const { transmit, identity, hash, io } = request;
  return await signWithCard({
    transmit,
    hash,
    signer: identity.address,
    kdf: identity.info.kdf,
    readPin: (): Promise<Buffer> => readSigningPin(identity.info.pinTriesLeft, io),
    observer: { onAwaitingTouch: (): void => announceTouch(io.stderr) },
  });
}
