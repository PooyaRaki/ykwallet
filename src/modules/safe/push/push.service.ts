// The flow of `ykwallet safe push`, from a signature to a confirmation on the Queue Service. It knows nothing of arguments or
// stdout.
import type { Address } from 'viem';
import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import { postUpstreamSignature } from '#src/modules/safe/api/upstream.ts';
import type { SignatureRequest } from '#src/modules/safe/api/api.types.ts';
import type { PushModuleDependencies } from '#src/modules/safe/push/push.types.ts';

/**
 * Adds the signature on the Queue Service (see `postUpstreamSignature`).
 *
 * @param {SignatureRequest} args - The safeTxHash and the signature.
 * @param {Wallet} wallet - The wallet, whose terminal asks for a missing Queue Service.
 * @param {PushModuleDependencies} deps - The network.
 *
 * @returns {Promise<readonly Address[]>} The owners whose confirmations the service added.
 * @throws {Error} If the settings are invalid or the service refuses.
 */
export async function pushSignature(
  args: SignatureRequest,
  wallet: Wallet,
  deps: PushModuleDependencies,
): Promise<readonly Address[]> {
  return await postUpstreamSignature({ http: deps.http, wallet }, args);
}
