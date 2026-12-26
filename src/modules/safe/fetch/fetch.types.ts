import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { CardAccess } from '#src/core/guard/guard.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { GuardedCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';

/** What the fetch module is built from: stdout, the configuration and the network. */
export interface FetchModuleDependencies {
  /** Where the command prints its result. */
  readonly stdout: TextOutput;
  /** Where the Safe services are, and the API key. */
  readonly config: ConfigModule;
  readonly http: HttpFetch;
}

/** The `fetch` module: its command, run with a YubiKey the PIN guard unlocked. */
export type FetchModule = GuardedCommand<CardAccess>;
