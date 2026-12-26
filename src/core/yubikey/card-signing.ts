// Signing on a card its user PIN already unlocked. Each signature still waits for a touch.
import type { Hex } from 'viem';
import { writeLine } from '#src/core/terminal/painter.ts';
import { signWithCard } from '#src/core/card/card-signer.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { OpenCard } from '#src/core/yubikey/yubikey.types.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { KeyIdentity, BitcoinKeyIdentity } from '#src/core/card/card.types.ts';
import { signWithAuthenticationKey } from '#src/core/card/authentication-signer.ts';
import { SIGN_COMMANDS, BITCOIN_SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';

/**
 * Signs a hash with the signature key: announces the touch, then checks the signature recovers to the card's address.
 *
 * @param {OpenCard<KeyIdentity>} card - The session, unlocked for a signature.
 * @param {Hex} hash - The 32-byte hash to sign.
 * @param {PromptIo} io - Where the touch is announced.
 *
 * @returns {Promise<Hex>} The 65-byte signature.
 * @throws {Error} If the card refuses (it is locked, say), or the signature does not recover to the address.
 */
export async function signHash(card: OpenCard<KeyIdentity>, hash: Hex, io: PromptIo): Promise<Hex> {
  return await signWithCard({
    transmit: card.transmitWith(SIGN_COMMANDS),
    hash,
    signer: card.identity.address,
    onAwaitingTouch: (): void => writeLine(io.stderr, `${EMOJI.touch} ${YUBIKEY_MESSAGES.touchRequest}`, 'prompt'),
  });
}

/**
 * Signs digests with the Bitcoin key: announces each touch (`n of N` when there are several) and checks each signature
 * against the card's Bitcoin key.
 *
 * @param {OpenCard<BitcoinKeyIdentity>} card - The session, unlocked for mode 82.
 * @param {readonly Buffer[]} digests - The 32-byte digests to sign, in order.
 * @param {PromptIo} io - Where the touches are announced.
 *
 * @returns {Promise<Buffer[]>} One 64-byte compact low-S signature per digest, in digest order.
 * @throws {Error} If the card refuses (it is locked, say), or a signature does not verify.
 */
export async function signDigests(
  card: OpenCard<BitcoinKeyIdentity>,
  digests: readonly Buffer[],
  io: PromptIo,
): Promise<Buffer[]> {
  return await signWithAuthenticationKey({
    transmit: card.transmitWith(BITCOIN_SIGN_COMMANDS),
    digests,
    publicKey: card.identity.publicKey,
    onAwaitingTouch: (index: number, total: number): void => {
      const notice = total === 1 ? YUBIKEY_MESSAGES.touchRequest : YUBIKEY_MESSAGES.touchRequestOf(index, total);
      writeLine(io.stderr, `${EMOJI.touch} ${notice}`, 'prompt');
    },
  });
}
