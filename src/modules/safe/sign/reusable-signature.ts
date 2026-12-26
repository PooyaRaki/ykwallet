// The signature this key already gave for a transaction: a YubiKey signs with a random nonce, so only reusing it gives the
// same bytes twice.
import type { Hex } from 'viem';
import { writeLine } from '#src/core/terminal/painter.ts';
import { toPrintable } from '#src/shared/text/printable.ts';
import { findSignatureBy } from '#src/core/crypto/signature.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import type { SigningWallet } from '#src/core/wallet/wallet.types.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { fetchUpstreamSignatures } from '#src/modules/safe/api/upstream.ts';
import type { SigningRequest } from '#src/modules/safe/sign/safe/safe.types.ts';
import type { SignModuleDependencies } from '#src/modules/safe/sign/sign.types.ts';

/**
 * Words the warning for a lookup that failed.
 *
 * @param {unknown} error - Why it failed.
 *
 * @returns {string} The warning, on one line.
 */
function lookupWarning(error: unknown): string {
  const reason = toPrintable(errorMessage(error).replaceAll(/\s*\n\s*/gu, ' '));
  return `${EMOJI.alert} ${SIGN_MESSAGES.reuseUnknown(reason)}`;
}

/**
 * Looks on the chain's Transaction Service for the signature the wallet already gave for this transaction. The service
 * is not trusted: only a signature over the locally computed hash that recovers to the wallet's address counts. A chain
 * without a service, or a lookup that fails, is told on stderr and never stops the signing.
 *
 * @param {SigningRequest} request - The validated transaction and its locally computed hash.
 * @param {SigningWallet} wallet - The wallet that would sign.
 * @param {SignModuleDependencies} deps - The network.
 *
 * @returns {Promise<Hex | undefined>} The signature; `undefined` when a new one is needed.
 */
export async function findReusableSignature(
  { hash, transaction }: SigningRequest,
  wallet: SigningWallet,
  deps: SignModuleDependencies,
): Promise<Hex | undefined> {
  const { chainId } = transaction;
  try {
    const signatures = await fetchUpstreamSignatures({ http: deps.http, wallet }, { safeTxHash: hash, chainId });
    if (signatures === undefined) {
      writeLine(wallet.io.stderr, SIGN_MESSAGES.reuseNoService(chainId), 'muted');
      return undefined;
    }
    return await findSignatureBy(hash, signatures, wallet.address);
  } catch (error) {
    writeLine(wallet.io.stderr, lookupWarning(error), 'warning');
    return undefined;
  }
}
