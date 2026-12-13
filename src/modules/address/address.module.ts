import type { CliCommand } from '#src/core/terminal/terminal.types.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { runAddressCommand } from '#src/modules/address/address.command.ts';
import type { AddressModuleDependencies } from '#src/modules/address/address.types.ts';

/**
 * Builds the address module: the `ykwallet address` command, bound to its dependencies.
 *
 * @param {AddressModuleDependencies} deps - The streams, signals, the YubiKey module and the random source.
 *
 * @returns {CliCommand} The command, as the router lists, explains and runs it.
 */
export function createAddressModule(deps: AddressModuleDependencies): CliCommand {
  return {
    name: 'address',
    summary: ADDRESS_MESSAGES.summary,
    help: ADDRESS_MESSAGES.help,
    run: (args: readonly string[]): Promise<number> => runAddressCommand(args, deps),
  };
}
