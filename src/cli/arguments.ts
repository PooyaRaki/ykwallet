import { parseArgs } from 'node:util';
import { USAGE } from './cli.constants.ts';
import { signerAddressSchema } from './cli.schemas.ts';
import { parseWith } from '../utils/validation.ts';
import type { CliArguments } from '../types/cli.types.ts';
import { hash32Schema } from '../signature/signature.schemas.ts';

/**
 * Parses the options and positionals strictly.
 *
 * @param args - Arguments after the script name.
 * @returns The raw parsed values.
 * @throws With the usage line on unknown options, missing values or a wrong number of positionals.
 */
function parseRaw(args: readonly string[]): { positional: string; signer: string | undefined; insecure: boolean } {
  let parsed: ReturnType<typeof parseOptions>;
  try {
    parsed = parseOptions(args);
  } catch (error) {
    throw new Error(`${(error as Error).message}. ${USAGE}`, { cause: error });
  }
  const [positional, ...rest] = parsed.positionals;
  if (positional === undefined || rest.length > 0) {
    throw new Error(`Expected exactly one safeTxHash argument. ${USAGE}`);
  }
  return { positional, signer: parsed.values.signer, insecure: parsed.values['i-accept-insecure-card'] === true };
}

/**
 * Runs `node:util` `parseArgs` in strict mode with the supported options.
 *
 * @param args - Arguments after the script name.
 * @returns The parsed values and positionals.
 * @throws On unknown options or malformed option values.
 */
function parseOptions(args: readonly string[]): {
  values: { signer?: string | undefined; 'i-accept-insecure-card'?: boolean | undefined };
  positionals: string[];
} {
  return parseArgs({
    args: [...args],
    strict: true,
    allowPositionals: true,
    options: {
      signer: { type: 'string' },
      'i-accept-insecure-card': { type: 'boolean' },
    },
  });
}

/**
 * Parses and validates the command-line arguments.
 *
 * @param args - Arguments after the script name (`process.argv.slice(2)`).
 * @returns The validated arguments.
 * @throws If the arguments are malformed (the message includes the usage line).
 */
export function parseCliArguments(args: readonly string[]): CliArguments {
  const { positional, signer, insecure } = parseRaw(args);
  return {
    hash: parseWith(hash32Schema, positional, 'safeTxHash'),
    signer: signer === undefined ? undefined : parseWith(signerAddressSchema, signer, '--signer'),
    acceptInsecureCard: insecure,
  };
}
