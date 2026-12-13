// The flow of `ykwallet safe push`, from a signature to a confirmation on the Queue Service. It knows nothing of arguments or
// stdout.
import type { Address } from 'viem';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { postUpstreamSignature } from '#src/modules/safe/api/upstream.ts';
import type { SignatureRequest } from '#src/modules/safe/api/api.types.ts';
import type { PushModuleDependencies } from '#src/modules/safe/push/push.types.ts';

/**
 * Adds the signature on the Queue Service, online only (see `postUpstreamSignature`).
 *
 * @param {SignatureRequest} args - The safeTxHash and the signature.
 * @param {PushModuleDependencies} deps - The configuration and the network.
 * @param {PromptIo | undefined} prompts - Asks for a missing Queue Service; `undefined` without a terminal.
 *
 * @returns {Promise<readonly Address[]>} The owners whose confirmations the service added.
 * @throws {Error} In offline mode, if the configuration is invalid, without a Queue Service, or if the service refuses.
 */
export async function pushSignature(
  args: SignatureRequest,
  deps: PushModuleDependencies,
  prompts: PromptIo | undefined,
): Promise<readonly Address[]> {
  return await postUpstreamSignature({ config: deps.config, http: deps.http, prompts }, args);
}
