import { writeLine } from '#src/core/terminal/painter.ts';
import type { CardAccess } from '#src/core/guard/guard.types.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { pushSignature } from '#src/modules/safe/push/push.service.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import type { SignatureRequest } from '#src/modules/safe/api/api.types.ts';
import { pushArgumentsSchema } from '#src/modules/safe/push/push.schemas.ts';
import type { PushModuleDependencies } from '#src/modules/safe/push/push.types.ts';
import { PUSH_PATH, PUSH_OPTIONS } from '#src/modules/safe/push/push.constants.ts';

/**
 * Parses and validates the command-line arguments: a safeTxHash, then a signature.
 *
 * @param {readonly string[]} args - Arguments after `push`.
 *
 * @returns {SignatureRequest} The lower-case hash and signature.
 * @throws {Error} If the arguments are malformed (the message includes the usage line).
 */
export function parsePushArguments(args: readonly string[]): SignatureRequest {
  return parseArguments(pushArgumentsSchema, readArguments(args, PUSH_OPTIONS, PUSH_PATH));
}

/**
 * The `ykwallet safe push` command: runs {@link pushSignature} and names the owner whose signature was added: its address
 * alone on stdout, for a script, and a confirmation on stderr. A missing Queue Service is asked for. Its guard has
 * checked the arguments, and reports any error.
 *
 * @param {readonly string[]} args - The arguments after `push`.
 * @param {CardAccess} access - The unlocked YubiKey and the terminal, from the PIN guard.
 * @param {PushModuleDependencies} deps - Stdout, the configuration and the network.
 *
 * @throws {Error} If the service refuses the signature.
 */
export async function runPushCommand(
  args: readonly string[],
  access: CardAccess,
  deps: PushModuleDependencies,
): Promise<void> {
  const owners = await pushSignature(parsePushArguments(args), access, deps);
  for (const owner of owners) {
    deps.stdout.write(`${owner}\n`);
    writeLine(access.io.stderr, `${EMOJI.success} ${PUSH_MESSAGES.added(owner)}`, 'success');
  }
}
