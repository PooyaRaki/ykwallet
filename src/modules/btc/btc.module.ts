import { createBtcSendModule } from '#src/modules/btc/send/send.module.ts';
import { createBtcAddressModule } from '#src/modules/btc/address/address.module.ts';
import { createBtcBalanceModule } from '#src/modules/btc/balance/balance.module.ts';
import type { BtcModule, BtcModuleDependencies } from '#src/modules/btc/btc.types.ts';

/**
 * Builds the Bitcoin module, as a Nest module imports its sub-modules: each command, given what it needs.
 *
 * @param {BtcModuleDependencies} deps - Stdout, the configuration, the network and randomness.
 *
 * @returns {BtcModule} The commands.
 */
export function createBtcModule(deps: BtcModuleDependencies): BtcModule {
  const { stdout, config, http, random } = deps;
  return {
    address: createBtcAddressModule({ stdout, config, random }),
    balance: createBtcBalanceModule({ stdout, config, http }),
    send: createBtcSendModule({ stdout, config, http }),
  };
}
