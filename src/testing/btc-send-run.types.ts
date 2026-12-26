import type { FakeHttp } from '#src/testing/fake-http.ts';
import type { FakeSignals } from '#src/testing/fake-signals.ts';
import type { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { Run, FakeCard } from '#src/testing/testing.types.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import type { FeeEstimates, UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';

/** An output of the wallet's address, and the transaction that made it. */
export interface FundedOutput {
  /** The output, under the id of its transaction. */
  readonly output: UnspentOutput;
  /** The transaction, as raw hex. */
  readonly rawTransaction: string;
}

/** How a fake `ykwallet btc send` run goes. */
export interface SendRunOptions {
  /** The address's unspent outputs; each gets a transaction that funds it, and that transaction's id. */
  readonly outputs: readonly UnspentOutput[];
  /** Whether one transaction made all the outputs; each has its own by default. */
  readonly oneTransaction?: boolean;
  /** What a lying server lists instead of the true outputs. */
  readonly listed?: (outputs: readonly UnspentOutput[]) => readonly UnspentOutput[];
  /** The server's fee estimates (the 3-block target included). */
  readonly estimates: FeeEstimates;
  /** The answer to the confirmation question; `y` by default. */
  readonly confirm?: string;
  /** The PINs typed after the confirmation; one by default. */
  readonly signingPins?: readonly string[];
  /** Whether the YubiKey is gone before its last session is closed. */
  readonly pulledOutAfterBroadcast?: boolean;
  /** The card; a set-up one by default. */
  readonly card?: FakeCard;
  /** The broadcast answer; one accepting the transaction by default. */
  readonly broadcast?: FakeHttpAnswer;
  /** The process signals; fresh ones by default. */
  readonly signals?: FakeSignals;
  /** The terminal, whose screen shows what is on stderr at any moment; a fresh one by default. */
  readonly terminal?: FakeTerminal;
}

/** A fake `ykwallet btc send` run. */
export interface SendRun {
  /** What the command printed and returned. */
  readonly run: Run;
  /** The card it signed on. */
  readonly card: FakeCard;
  /** The fake Esplora server, with the requests it received. */
  readonly http: FakeHttp;
  /** The outputs as they truly are, under the ids of their transactions. */
  readonly outputs: readonly UnspentOutput[];
  /** The raw transaction broadcast, as hex; `undefined` when none was. */
  readonly broadcast: string | undefined;
}
