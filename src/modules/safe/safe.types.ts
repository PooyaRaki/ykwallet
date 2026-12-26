import type { Loader } from '#src/shared/async/async.types.ts';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { PushModule } from '#src/modules/safe/push/push.types.ts';
import type { SignModule } from '#src/modules/safe/sign/sign.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { FetchModule } from '#src/modules/safe/fetch/fetch.types.ts';

/** What the Safe commands are built from: stdout and the network. */
export interface SafeModuleDependencies {
  /** Where each command prints its result. */
  readonly stdout: TextOutput;
  /** Sends one HTTP request to a Safe service. */
  readonly http: HttpFetch;
}

/** The Safe module: its three commands, each loaded when it runs. */
export interface SafeModule {
  /** `fetch`: a pending transaction from the Transaction Service. */
  readonly fetch: Loader<FetchModule>;
  /** `sign`: a Safe transaction signed with the wallet. */
  readonly sign: Loader<SignModule>;
  /** `push`: a signature added to a pending transaction. */
  readonly push: Loader<PushModule>;
}
