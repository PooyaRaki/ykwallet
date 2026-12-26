import type { BtcSendModule } from '#src/modules/btc/send/send.types.ts';
import type { BtcAddressModule } from '#src/modules/btc/address/address.types.ts';
import type { BtcBalanceModule } from '#src/modules/btc/balance/balance.types.ts';
import type { BtcModule, BtcModuleDependencies } from '#src/modules/btc/btc.types.ts';

/**
 * Builds the Bitcoin module, as a Nest module lazy-loads its sub-modules: each command, given what it needs and loaded
 * only when it runs.
 *
 * @param {BtcModuleDependencies} deps - Stdout, the network and randomness.
 *
 * @returns {BtcModule} The loaders of the commands.
 */
export function createBtcModule(deps: BtcModuleDependencies): BtcModule {
  const { stdout, http, random } = deps;
  return {
    address: async (): Promise<BtcAddressModule> =>
      (await import('#src/modules/btc/address/address.module.ts')).createBtcAddressModule({ stdout, random }),
    balance: async (): Promise<BtcBalanceModule> =>
      (await import('#src/modules/btc/balance/balance.module.ts')).createBtcBalanceModule({ stdout, http }),
    send: async (): Promise<BtcSendModule> =>
      (await import('#src/modules/btc/send/send.module.ts')).createBtcSendModule({ stdout, http }),
  };
}
