import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { pushSignature } from '#src/modules/safe/push/push.service.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import type { SignatureRequest } from '#src/modules/safe/api/api.types.ts';
import { pushArgumentsSchema } from '#src/modules/safe/push/push.schemas.ts';
import type { PushModuleDependencies } from '#src/modules/safe/push/push.types.ts';
import { PUSH_PATH, PUSH_OPTIONS } from '#src/modules/safe/push/push.constants.ts';
import { runCommand, withPromptsIfTerminal } from '#src/core/terminal/command-runner.ts';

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
 * The `ykwallet safe push` command: parses the arguments, runs {@link pushSignature}, and names the owner whose signature was
 * added: its address alone on stdout, for a script, and a confirmation on stderr. It needs no card. On a terminal it asks for a missing Queue Service; without one (a script)
 * that is an error. An error is one `Error: …` line on stderr.
 *
 * @param {readonly string[]} args - The arguments after `push`.
 * @param {PushModuleDependencies} deps - The terminal, the streams, the configuration and the network.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error.
 */
export async function runPushCommand(args: readonly string[], deps: PushModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    const request = parsePushArguments(args);
    const owners = await withPromptsIfTerminal(deps, (prompts) => pushSignature(request, deps, prompts));
    for (const owner of owners) {
      deps.stdout.write(`${owner}\n`);
      writeLine(deps.stderr, `${EMOJI.success} ${PUSH_MESSAGES.added(owner)}`, 'success');
    }
  });
}
