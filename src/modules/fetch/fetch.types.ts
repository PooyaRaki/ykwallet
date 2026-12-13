import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { CommandIo } from '#src/core/terminal/terminal.types.ts';
import type { HttpFetch } from '#src/core/safe-api/safe-api.types.ts';

/** What the fetch module is built from: the terminal, the streams, the signals, the configuration and the network. */
export interface FetchModuleDependencies extends CommandIo {
  /** Whether `ykwallet` may go online, where the Safe services are, and the API key. */
  readonly config: ConfigModule;
  readonly http: HttpFetch;
}
