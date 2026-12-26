import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { SpendPlan } from '#src/modules/btc/tx/tx.types.ts';
import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { GuardedCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import type { EsploraDependencies } from '#src/modules/btc/api/api.types.ts';

/** What `ykwallet btc send` is built from: stdout, the configuration and the network. */
export interface BtcSendModuleDependencies {
  /** Where the transaction id is printed. */
  readonly stdout: TextOutput;
  /** The configuration: the Bitcoin network and its Esplora server. */
  readonly config: ConfigModule;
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

/** The `btc send` module: its command, run with a YubiKey the PIN guard unlocked. */
export type BtcSendModule = GuardedCommand<BitcoinAccess>;
