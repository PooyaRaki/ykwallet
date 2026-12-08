import { parseCliArguments } from '#src/modules/sign/arguments.ts';
import { signTransaction } from '#src/modules/sign/sign.service.ts';
import type { SignModuleDependencies } from '#src/modules/sign/sign.types.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';

/**
 * The `yksafe sign` command: parses the arguments, runs {@link signTransaction} with the terminal in raw mode, and
 * prints the signature to stdout. Prompts, progress and errors go to stderr; an error is one `Error: …` line.
 *
 * @param {readonly string[]} args - The arguments after `sign`.
 * @param {SignModuleDependencies} deps - The streams, signals and the YubiKey module.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runSignCommand(args: readonly string[], deps: SignModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    const parsed = parseCliArguments(args);
    const signature = await withRawTerminal(deps, (phase) => signTransaction(parsed, phase, deps));
    deps.stdout.write(`${signature}\n`);
  });
}
