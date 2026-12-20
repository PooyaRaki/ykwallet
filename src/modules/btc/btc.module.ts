import { createBtcSendModule } from '#src/modules/btc/send/send.module.ts';
import { createBtcAddressModule } from '#src/modules/btc/address/address.module.ts';
import { createBtcBalanceModule } from '#src/modules/btc/balance/balance.module.ts';
import type { BtcModule, BtcModuleDependencies } from '#src/modules/btc/btc.types.ts';

/**
 * Builds the Bitcoin module, as a Nest module imports its sub-modules: each command, given what it needs.
 *
 * @param {BtcModuleDependencies} deps - The terminal and streams, the YubiKey and config modules, the network and
 * randomness.
 *
 * @returns {BtcModule} The commands.
 */
export function createBtcModule(deps: BtcModuleDependencies): BtcModule {
  const { terminal, stdout, stderr, signals, yubiKey, config, http, random } = deps;
  const io = { terminal, stdout, stderr, signals };
  return {
    address: createBtcAddressModule({ ...io, yubiKey, config, random }),
    balance: createBtcBalanceModule({ ...io, yubiKey, config, http }),
    send: createBtcSendModule({ ...io, yubiKey, config, http }),
  };
}
