import type { FakeHttp } from '#src/testing/fake-http.ts';
import type { Run, FakeCard } from '#src/testing/testing.types.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import type { FeeEstimates, UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';

/** How a fake `ykwallet btc send` run goes. */
export interface SendRunOptions {
  /** The address's unspent outputs, as the server lists them. */
  readonly outputs: readonly UnspentOutput[];
  /** The server's fee estimates (the 3-block target included). */
  readonly estimates: FeeEstimates;
  /** The answer to the confirmation question; `y` by default. */
  readonly confirm?: string;
  /** The card; a set-up one by default. */
  readonly card?: FakeCard;
  /** The broadcast answer; one accepting the transaction by default. */
  readonly broadcast?: FakeHttpAnswer;
}

/** A fake `ykwallet btc send` run. */
export interface SendRun {
  /** What the command printed and returned. */
  readonly run: Run;
  /** The card it signed on. */
  readonly card: FakeCard;
  /** The fake Esplora server, with the requests it received. */
  readonly http: FakeHttp;
}
