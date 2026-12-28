// The signature this key already gave for a transaction: a YubiKey signs with a random nonce, so only reusing it gives the
// same bytes twice.
import type { Hex } from 'viem';
import { writeLine } from '#src/core/terminal/painter.ts';
import { findSignatureBy } from '#src/core/crypto/signature.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { printableError } from '#src/shared/text/printable-error.ts';
import type { SigningWallet } from '#src/core/wallet/wallet.types.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { fetchSignatures } from '#src/modules/safe/api/queue-service.ts';
import { MAX_ERROR_DETAIL_LENGTH } from '#src/modules/safe/api/api.constants.ts';
import type { SignModuleDependencies } from '#src/modules/safe/sign/sign.types.ts';

/**
 * Words the warning for a lookup that failed.
 *
 * @param {unknown} error - Why it failed.
 *
 * @returns {string} The warning, on one line, its reason cut to a readable length.
 */
function lookupWarning(error: unknown): string {
  const reason = printableError(error).slice(0, MAX_ERROR_DETAIL_LENGTH);
  return `${EMOJI.alert} ${SIGN_MESSAGES.reuseUnknown(reason)}`;
}

/**
 * Fetches the signatures the Queue Service holds for a transaction, telling on stderr what it does. A Queue Service that
 * is not set is not asked for: no network is used then.
 *
 * @param {Hex} hash - The locally computed safeTxHash.
 * @param {SigningWallet} wallet - The wallet that would sign, and its settings.
 * @param {SignModuleDependencies} deps - The network.
 *
 * @returns {Promise<readonly Hex[]>} The signatures, not checked; none without a Queue Service.
 * @throws {Error} If the settings are invalid, the service cannot be reached, or its answer is invalid.
 */
async function heldSignatures(
  hash: Hex,
  { io, settings }: SigningWallet,
  { http }: SignModuleDependencies,
): Promise<readonly Hex[]> {
  const { apiKey, queueService } = await settings.load();
  if (queueService === undefined) {
    writeLine(io.stderr, SIGN_MESSAGES.reuseNoService, 'muted');
    return [];
  }
  writeLine(io.stderr, SIGN_MESSAGES.reuseCheck, 'muted');
  return await fetchSignatures({ baseUrl: queueService, apiKey }, http, hash);
}

/**
 * Looks on the Queue Service, where signatures are pushed, for the one the wallet already gave for this transaction. The
 * service is not trusted: only a signature over the locally computed hash that recovers to the wallet's address counts.
 * A Queue Service that is not set, or a lookup that fails, is told on stderr and never stops the signing.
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
  try {
    return await findSignatureBy(hash, await heldSignatures(hash, wallet, deps), wallet.address);
  } catch (error) {
    writeLine(wallet.io.stderr, lookupWarning(error), 'warning');
    return undefined;
  }
}
