import { parseArgs } from 'node:util';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { SIGN_MESSAGES } from '#src/features/sign/sign.messages.ts';
import type { CliArguments } from '#src/features/sign/sign.types.ts';
import { addressSchema } from '#src/shared/validation/address.schemas.ts';

/**
 * Runs `node:util` `parseArgs` in strict mode, so unknown options and options without a value are refused.
 *
 * @param {readonly string[]} args - Arguments after the script name.
 *
 * @returns {{ values: object; positionals: string[] }} The recognised option values and the positional arguments.
 * @throws {Error} With the usage line appended, on any malformed option.
 */
function parseOptions(args: readonly string[]): {
  values: { signer?: string | undefined; 'i-accept-old-firmware'?: boolean | undefined };
  positionals: string[];
} {
  try {
    return parseArgs({
      args: [...args],
      strict: true,
      allowPositionals: true,
      options: {
        signer: { type: 'string' },
        'i-accept-old-firmware': { type: 'boolean' },
      },
    });
  } catch (error) {
    throw new Error(SIGN_MESSAGES.badOption(errorMessage(error), SIGN_MESSAGES.usage), { cause: error });
  }
}

/**
 * Parses and validates the command-line arguments: exactly one transaction JSON, plus the optional `--signer`
 * address and `--i-accept-old-firmware` flag.
 *
 * @param {readonly string[]} args - Arguments after the script name (`process.argv.slice(2)`).
 *
 * @returns {CliArguments} The transaction JSON, the optional checksummed signer, and the override flag.
 * @throws {Error} If the arguments are malformed (the message includes the usage line).
 */
export function parseCliArguments(args: readonly string[]): CliArguments {
  const { values, positionals } = parseOptions(args);
  const [transactionJson, ...extra] = positionals;
  if (transactionJson === undefined || transactionJson === '' || extra.length > 0) {
    throw new Error(SIGN_MESSAGES.oneTransaction(SIGN_MESSAGES.usage));
  }
  return {
    transactionJson,
    signer: values.signer === undefined ? undefined : parseWith(addressSchema, values.signer, '--signer'),
    acceptOldFirmware: values['i-accept-old-firmware'] === true,
  };
}
