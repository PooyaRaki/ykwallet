// The flow of `ykwallet safe push`, from a signature to a confirmation on the Queue Service. It knows nothing of arguments or
// stdout.
import type { Address } from 'viem';
import type { PromptContext } from '#src/core/terminal/terminal.types.ts';
import { postUpstreamSignature } from '#src/modules/safe/api/upstream.ts';
import type { SignatureRequest } from '#src/modules/safe/api/api.types.ts';
import type { PushModuleDependencies } from '#src/modules/safe/push/push.types.ts';

/**
 * Adds the signature on the Queue Service, online only (see `postUpstreamSignature`).
 *
 * @param {SignatureRequest} args - The safeTxHash and the signature.
 * @param {PushModuleDependencies} deps - The configuration and the network.
 * @param {PromptContext | undefined} prompts - Asks for a missing Queue Service, and for the PIN of an encrypted
 * configuration; `undefined` without a terminal.
 *
 * @returns {Promise<readonly Address[]>} The owners whose confirmations the service added.
 * @throws {Error} In offline mode, if the configuration is invalid, without a Queue Service, or if the service refuses.
 */
export async function pushSignature(
  args: SignatureRequest,
  deps: PushModuleDependencies,
  prompts: PromptContext | undefined,
): Promise<readonly Address[]> {
  return await postUpstreamSignature({ config: deps.config, http: deps.http, prompts }, args);
}
