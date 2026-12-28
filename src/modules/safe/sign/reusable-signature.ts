// The signature this key already gave for a transaction: a YubiKey signs with a random nonce, so only reusing it gives the
// same bytes twice.
import type { Hex } from 'viem';
import { writeLine } from '#src/core/terminal/painter.ts';
import { findSignatureBy } from '#src/core/crypto/signature.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { printableError } from '#src/shared/text/printable-error.ts';
import type { SigningWallet } from '#src/core/wallet/wallet.types.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { readSignatures, fetchSignatures } from '#src/modules/safe/api/queue-service.ts';
import type { SignatureLookup, SignModuleDependencies } from '#src/modules/safe/sign/sign.types.ts';

/**
 * Gets the signatures the Queue Service holds for a transaction: those that came with a fetched one, or the service's
 * answer to a request of its own, told on stderr. A Queue Service that is not set is not asked for: no network is used
 * then.
 *
 * @param {SignatureLookup} lookup - The safeTxHash, and the signatures that came with the transaction, if it was fetched.
 * @param {SigningWallet} wallet - The wallet that would sign.
 * @param {SignModuleDependencies} deps - The network.
 *
 * @returns {Promise<readonly Hex[] | undefined>} The signatures, whoever they are from; `undefined` without a service.
 * @throws {Error} If the settings are invalid, the service cannot be reached or its answer is invalid.
 */
async function queuedSignatures(
  { hash, held }: SignatureLookup,
  { io, settings }: SigningWallet,
  { http }: SignModuleDependencies,
): Promise<readonly Hex[] | undefined> {
  if (held !== undefined) {
    return readSignatures(held);
  }
  const { apiKey, queueService } = await settings.load();
  if (queueService === undefined) {
    return undefined;
  }
  writeLine(io.stderr, SIGN_MESSAGES.reuseCheck, 'muted');
  return await fetchSignatures({ baseUrl: queueService, apiKey }, http, hash);
}

/**
 * Looks among the signatures on the Queue Service, where they are pushed, for the one the wallet already gave for this
 * transaction. The service is not trusted: only a signature over the locally computed hash that recovers to the wallet's
 * address counts. Every reason for a new signature is told on stderr, and none stops the signing.
 *
 * @param {SignatureLookup} lookup - The safeTxHash, and the signatures that came with the transaction, if it was fetched.
 * @param {SigningWallet} wallet - The wallet that would sign.
 * @param {SignModuleDependencies} deps - The network.
 *
 * @returns {Promise<Hex | undefined>} The signature; `undefined` when a new one is needed.
 */
export async function findReusableSignature(
  lookup: SignatureLookup,
  wallet: SigningWallet,
  deps: SignModuleDependencies,
): Promise<Hex | undefined> {
  const { stderr } = wallet.io;
  try {
    const signatures = await queuedSignatures(lookup, wallet, deps);
    const signature = signatures && (await findSignatureBy(lookup.hash, signatures, wallet.address));
    if (signature === undefined) {
      writeLine(stderr, signatures ? SIGN_MESSAGES.reuseNotFound : SIGN_MESSAGES.reuseNoService, 'muted');
    }
    return signature;
  } catch (error) {
    writeLine(stderr, `${EMOJI.alert} ${SIGN_MESSAGES.reuseUnknown(printableError(error))}`, 'warning');
    return undefined;
  }
}
