// The "what is being signed" steps of the sign command. Task 4 replaces both functions: loading and hashing the
// transaction JSON, and displaying it for an explicit `sign` confirmation.
import type { CliArguments, TextOutput } from '../types/cli.types.ts';
import type { SigningRequest } from '../types/safe.types.ts';
import type { AvailableYubiKey } from '../types/yubikey.types.ts';

/**
 * Builds the signing request from the arguments (flow step 2).
 *
 * @param args - Validated command-line arguments.
 * @returns The request: the hash to sign.
 */
export function prepareSigningRequest(args: CliArguments): SigningRequest {
  return { hash: args.hash };
}

/**
 * Shows what is about to be signed, before the PIN prompt (flow step 7).
 *
 * @param request - What will be signed.
 * @param key - The chosen and re-checked key.
 * @param stderr - Output.
 * @returns A promise that settles once the user may proceed.
 */
export function confirmSigningRequest(
  request: SigningRequest,
  key: AvailableYubiKey,
  stderr: TextOutput,
): Promise<void> {
  stderr.write(`Signer:     ${key.address}\nsafeTxHash: ${request.hash}\n`);
  return Promise.resolve();
}
