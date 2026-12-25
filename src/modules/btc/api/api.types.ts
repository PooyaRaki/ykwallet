import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { FeeEstimates } from '#src/modules/btc/tx/tx.types.ts';
import type { ESPLORA_TARGET_BLOCKS } from '#src/modules/btc/api/api.constants.ts';

/** What the Esplora client needs: the network, and the server of the configured Bitcoin network. */
export interface EsploraDependencies {
  /** Sends the requests. */
  readonly http: HttpFetch;
  /** Base URL of the Esplora API, without a final `/` (such as `https://mempool.space/api`). */
  readonly baseUrl: string;
}

/** Fee estimates that include the target the default fee rate comes from. */
export type TargetedFeeEstimates = FeeEstimates & Readonly<Record<typeof ESPLORA_TARGET_BLOCKS, number>>;

/** What an error status of the server is reported with. */
export interface EsploraStatusErrorOptions extends ErrorOptions {
  /** The HTTP status code. */
  readonly status: number;
}
