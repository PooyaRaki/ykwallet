import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { signArgumentsSchema } from '#src/modules/safe/sign/sign.schemas.ts';
import type { SignerAccess, SignerChoice } from '#src/core/guard/guard.types.ts';
import { SIGN_PATH, SIGN_OPTIONS } from '#src/modules/safe/sign/sign.constants.ts';
import { offerPush, signTransaction } from '#src/modules/safe/sign/sign.service.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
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
 * Checks what can be checked before any YubiKey is looked for: the arguments, and the transaction when it is given as
 * JSON, so a typing mistake costs no PIN entry.
 *
 * @param {readonly string[]} args - The arguments after `sign`.
 *
 * @throws {Error} If the arguments are malformed or the transaction is refused.
 */
export function checkSignArguments(args: readonly string[]): void {
  const { source } = parseCliArguments(args);
  if (source.kind === 'json') {
    parseSigningRequest(source.json);
  }
}

/**
 * Tells the PIN guard which keys the arguments accept.
 *
 * @param {readonly string[]} args - The arguments after `sign`, already checked.
 *
 * @returns {SignerChoice} The `--signer` address, if given, and what `--i-accept-old-firmware` changes.
 */
export function chooseSigner(args: readonly string[]): SignerChoice {
  const { signer, acceptOldFirmware } = parseCliArguments(args);
  return { signer, oldFirmware: acceptOldFirmware ? 'accept' : 'overridable' };
}

/**
 * The `ykwallet safe sign` command: runs {@link signTransaction} on the unlocked YubiKey, prints the signature to stdout,
 * then runs {@link offerPush}. The signature is printed before the push is offered, so it is never lost to a failed push.
 * Its guard has checked the arguments, and reports any error.
 *
 * @param {readonly string[]} args - The arguments after `sign`.
 * @param {SignerAccess} access - The unlocked YubiKey and the terminal, from the PIN guard.
 * @param {SignModuleDependencies} deps - Stdout, the configuration and the network.
 *
 * @throws {Error} If the transaction is refused, not confirmed, or not signed.
 */
export async function runSignCommand(
  args: readonly string[],
  access: SignerAccess,
  deps: SignModuleDependencies,
): Promise<void> {
  const signed = await signTransaction(parseCliArguments(args).source, access, deps);
  deps.stdout.write(`${signed.signature}\n`);
  await offerPush(signed, access, deps);
}
