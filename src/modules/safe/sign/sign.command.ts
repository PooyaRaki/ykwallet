import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { signArgumentsSchema } from '#src/modules/safe/sign/sign.schemas.ts';
import { SIGN_PATH, SIGN_OPTIONS } from '#src/modules/safe/sign/sign.constants.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';
import { offerPush, signTransaction } from '#src/modules/safe/sign/sign.service.ts';
import type { CliArguments, SignModuleDependencies } from '#src/modules/safe/sign/sign.types.ts';

/**
 * Parses and validates the command-line arguments: at most one transaction JSON or safeTxHash (with `--chain-id`), plus
 * the optional `--signer` address and `--i-accept-old-firmware` flag.
 *
 * @param {readonly string[]} args - Arguments after the script name (`process.argv.slice(2)`).
 *
 * @returns {CliArguments} Where the transaction comes from, the optional checksummed signer, and the override flag.
 * @throws {Error} If the arguments are malformed (the message includes the usage line).
 */
export function parseCliArguments(args: readonly string[]): CliArguments {
  return parseArguments(signArgumentsSchema, readArguments(args, SIGN_OPTIONS, SIGN_PATH));
}

/**
 * The `ykwallet safe sign` command: parses the arguments, runs {@link signTransaction} with the terminal in raw mode, prints
 * the signature to stdout, then runs {@link offerPush}. The signature is printed before the push is offered, so it is
 * never lost to a failed push. Prompts, progress and errors go to stderr; an error is one `Error: …` line.
 *
 * @param {readonly string[]} args - The arguments after `sign`.
 * @param {SignModuleDependencies} deps - The streams, signals, the YubiKey module, the configuration and the network.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runSignCommand(args: readonly string[], deps: SignModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    const parsed = parseCliArguments(args);
    await withRawTerminal(deps, async (phase) => {
      const signed = await signTransaction(parsed, phase, deps);
      deps.stdout.write(`${signed.signature}\n`);
      const io = { terminal: phase.terminal, stderr: deps.stderr };
      await offerPush(signed, { io, guard: phase.signalHandlers.guardSession }, deps);
    });
  });
}
