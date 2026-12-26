import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import type { GuardedCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';

/** What `ykwallet btc balance` is built from: stdout, the configuration and the network. */
export interface BtcBalanceModuleDependencies {
  /** Where the report is printed. */
  readonly stdout: TextOutput;
  /** The configuration: the Bitcoin network and its Esplora server. */
  readonly config: ConfigModule;
  /** Sends the request to the Esplora server. */
  readonly http: HttpFetch;
}

/** What an address holds. */
export interface BalanceReport {
  /** The card's Bitcoin address. */
  readonly address: string;
  /** Satoshis in confirmed outputs: what `btc send` can spend. */
  readonly confirmed: bigint;
  /** Satoshis in outputs not in a block yet. */
  readonly unconfirmed: bigint;
  /** Every unspent output, largest first. */
  readonly outputs: readonly UnspentOutput[];
}

/** The `btc balance` module: its command, run with a YubiKey the PIN guard unlocked. */
export type BtcBalanceModule = GuardedCommand<BitcoinAccess>;
