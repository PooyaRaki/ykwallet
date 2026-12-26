// The flow of `ykwallet safe push`, from a signature to a confirmation on the Queue Service. It knows nothing of arguments or
// stdout.
import type { Address } from 'viem';
import type { CardAccess } from '#src/core/guard/guard.types.ts';
import { postUpstreamSignature } from '#src/modules/safe/api/upstream.ts';
import type { SignatureRequest } from '#src/modules/safe/api/api.types.ts';
import type { PushModuleDependencies } from '#src/modules/safe/push/push.types.ts';

/**
 * Adds the signature on the Queue Service (see `postUpstreamSignature`).
 *
 * @param {SignatureRequest} args - The safeTxHash and the signature.
 * @param {CardAccess} access - The unlocked YubiKey and the terminal, to ask for a missing Queue Service.
 * @param {PushModuleDependencies} deps - The configuration and the network.
 *
 * @returns {Promise<readonly Address[]>} The owners whose confirmations the service added.
 * @throws {Error} If the configuration is invalid or the service refuses.
 */
export async function pushSignature(
  args: SignatureRequest,
  access: CardAccess,
  deps: PushModuleDependencies,
): Promise<readonly Address[]> {
  return await postUpstreamSignature({ config: deps.config, http: deps.http, access }, args);
}
