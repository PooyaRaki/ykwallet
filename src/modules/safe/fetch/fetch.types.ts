import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { ContextCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';

/** What the fetch module is built from: stdout and the network. */
export interface FetchModuleDependencies {
  /** Where the command prints its result. */
  readonly stdout: TextOutput;
  readonly http: HttpFetch;
}

/** The `fetch` module: its command. */
export type FetchModule = ContextCommand<Wallet>;
