import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import type { YubiKeyModule } from '#src/core/yubikey/yubikey.types.ts';
import type { CommandIo, PromptContext } from '#src/core/terminal/terminal.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** What `ykwallet btc balance` is built from: the streams and signals, the YubiKey and config modules, the network. */
export interface BtcBalanceModuleDependencies extends CommandIo {
  /** Finds and chooses the YubiKey, for its address. */
  readonly yubiKey: YubiKeyModule;
  /** The configuration: the Bitcoin network and its Esplora server. */
  readonly config: ConfigModule<PromptContext>;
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

/** The `btc balance` module: its command, as its route registers it. */
export interface BtcBalanceModule {
  /** Runs the command with the arguments after its path. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}
