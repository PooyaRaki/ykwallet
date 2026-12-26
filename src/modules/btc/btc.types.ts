import type { Loader } from '#src/shared/async/async.types.ts';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { BtcSendModule } from '#src/modules/btc/send/send.types.ts';
import type { BtcAddressModule } from '#src/modules/btc/address/address.types.ts';
import type { BtcBalanceModule } from '#src/modules/btc/balance/balance.types.ts';

/** What the Bitcoin module needs: what its commands need together. */
export interface BtcModuleDependencies {
  /** Where each command prints its result. */
  readonly stdout: TextOutput;
  /** Sends one HTTP request to the Esplora server. */
  readonly http: HttpFetch;
  /** Source of the random challenge of `address`. */
  readonly random: RandomBytes;
}

/** The Bitcoin module: its commands, each loaded when it runs. */
export interface BtcModule {
  /** `address`: the wallet's Bitcoin address, proven with a signature. */
  readonly address: Loader<BtcAddressModule>;
  /** `balance`: what the wallet's address holds, from the Esplora server. */
  readonly balance: Loader<BtcBalanceModule>;
  /** `send`: a payment from the wallet's address, signed and broadcast. */
  readonly send: Loader<BtcSendModule>;
}
