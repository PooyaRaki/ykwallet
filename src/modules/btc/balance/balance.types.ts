import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import type { ContextCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';

/** What `ykwallet btc balance` is built from: stdout and the network. */
export interface BtcBalanceModuleDependencies {
  /** Where the report is printed. */
  readonly stdout: TextOutput;
  /** Sends the request to the Esplora server. */
  readonly http: HttpFetch;
}

/** What an address holds. */
export interface BalanceReport {
  /** The wallet's Bitcoin address. */
  readonly address: string;
  /** Satoshis in confirmed outputs: what `btc send` can spend. */
  readonly confirmed: bigint;
  /** Satoshis in outputs not in a block yet. */
  readonly unconfirmed: bigint;
  /** Every unspent output, largest first. */
  readonly outputs: readonly UnspentOutput[];
}

/** The `btc balance` module: its command. */
export type BtcBalanceModule = ContextCommand<BitcoinWallet>;
