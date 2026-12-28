// The signature this key already gave for a transaction: a YubiKey signs with a random nonce, so only reusing it gives the
// same bytes twice.
import type { Hex } from 'viem';
import { writeLine } from '#src/core/terminal/painter.ts';
import { findSignatureBy } from '#src/core/crypto/signature.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { printableError } from '#src/shared/text/printable-error.ts';
import type { SigningWallet } from '#src/core/wallet/wallet.types.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import type { ServiceAccount } from '#src/modules/safe/api/api.types.ts';
import { fetchSignatures } from '#src/modules/safe/api/queue-service.ts';
import type { SignModuleDependencies } from '#src/modules/safe/sign/sign.types.ts';

/**
 * Asks the Queue Service for the signature the wallet already gave for a transaction, telling on stderr that it looks and
 * when it finds none.
 *
 * @param {ServiceAccount} service - The Queue Service and the API key.
 * @param {Hex} hash - The locally computed safeTxHash.
 * @param {SigningWallet} wallet - The wallet that would sign.
 * @param {SignModuleDependencies} deps - The network.
 *
 * @returns {Promise<Hex | undefined>} The signature, checked; `undefined` when the service holds none of the wallet's.
 * @throws {Error} If the service cannot be reached or its answer is invalid.
 */
async function searchQueue(
  service: ServiceAccount,
  hash: Hex,
  { io, address }: SigningWallet,
  { http }: SignModuleDependencies,
): Promise<Hex | undefined> {
  writeLine(io.stderr, SIGN_MESSAGES.reuseCheck, 'muted');
  const signature = await findSignatureBy(hash, await fetchSignatures(service, http, hash), address);
  if (signature === undefined) {
    writeLine(io.stderr, SIGN_MESSAGES.reuseNotFound, 'muted');
  }
  return signature;
}

/**
 * Looks on the Queue Service, where signatures are pushed, for the one the wallet already gave for this transaction. The
 * service is not trusted: only a signature over the locally computed hash that recovers to the wallet's address counts.
 * Every reason for a new signature is told on stderr, and none stops the signing. A Queue Service that is not set is not
 * asked for: no network is used then.
 *
 * @param {Hex} hash - The locally computed safeTxHash.
 * @param {SigningWallet} wallet - The wallet that would sign.
 * @param {SignModuleDependencies} deps - The network.
 *
 * @returns {Promise<Hex | undefined>} The signature; `undefined` when a new one is needed.
 */
export async function findReusableSignature(
  hash: Hex,
  wallet: SigningWallet,
  deps: SignModuleDependencies,
): Promise<Hex | undefined> {
  const { stderr } = wallet.io;
  try {
    const { apiKey, queueService } = await wallet.settings.load();
    if (queueService !== undefined) {
      return await searchQueue({ baseUrl: queueService, apiKey }, hash, wallet, deps);
    }
    writeLine(stderr, SIGN_MESSAGES.reuseNoService, 'muted');
  } catch (error) {
    writeLine(stderr, `${EMOJI.alert} ${SIGN_MESSAGES.reuseUnknown(printableError(error))}`, 'warning');
  }
  return undefined;
}
