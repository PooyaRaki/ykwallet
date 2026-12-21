import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { SpendPlan } from '#src/modules/btc/tx/tx.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { YubiKeyModule } from '#src/core/yubikey/yubikey.types.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import type { EsploraDependencies } from '#src/modules/btc/api/api.types.ts';
import type { CommandIo, PromptContext } from '#src/core/terminal/terminal.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** What `ykwallet btc send` is built from: the streams and signals, the YubiKey and config modules, the network. */
export interface BtcSendModuleDependencies extends CommandIo {
  /** Finds the YubiKey and signs on it. */
  readonly yubiKey: YubiKeyModule;
  /** The configuration: the Bitcoin network and its Esplora server. */
  readonly config: ConfigModule<PromptContext>;
  /** Sends the requests to the Esplora server. */
  readonly http: HttpFetch;
}

/** A payment as typed on the command line. */
export interface SendRequest {
  /** The recipient's address, checked against the configured network once it is known. */
  readonly destination: string;
  /** The satoshis to send, or `max` for everything confirmed minus the fee. */
  readonly amount: bigint | 'max';
  /** The fee rate in sat/vB from `--fee-rate`, or `undefined` for the server's 3-block estimate. */
  readonly feeRate: number | undefined;
}

/** Where a payment goes: the configured network, its Esplora server, and the recipient's output script on it. */
export interface PaymentNetwork {
  /** The configured Bitcoin network. */
  readonly network: BitcoinNetwork;
  /** The network's Esplora server. */
  readonly server: EsploraDependencies;
  /** The recipient's output script, checked against the network. */
  readonly recipientScript: Uint8Array;
}

/** A payment ready to sign: the plan shown to the user and the recipient's output script. */
export interface PlannedPayment {
  /** The inputs, amounts and fee the user confirmed. */
  readonly plan: SpendPlan;
  /** The recipient's output script, already checked against the network. */
  readonly recipientScript: Uint8Array;
}

/** The `btc send` module: its command, as its route registers it. */
export interface BtcSendModule {
  /** Runs the command with the arguments after its path. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}
