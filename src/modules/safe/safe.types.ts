import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { PushModule } from '#src/modules/safe/push/push.types.ts';
import type { SignModule } from '#src/modules/safe/sign/sign.types.ts';
import type { YubiKeyModule } from '#src/core/yubikey/yubikey.types.ts';
import type { FetchModule } from '#src/modules/safe/fetch/fetch.types.ts';
import type { CommandIo, PromptContext } from '#src/core/terminal/terminal.types.ts';

/** What the Safe module needs: what its fetch, sign and push commands need together. */
export interface SafeModuleDependencies extends CommandIo {
  /** Finds the YubiKey and signs on it, for `sign`. */
  readonly yubiKey: YubiKeyModule;
  /** The configuration: the mode and the Safe services. */
  readonly config: ConfigModule<PromptContext>;
  /** Sends one HTTP request to a Safe service. */
  readonly http: HttpFetch;
}

/** The Safe module: its three commands. */
export interface SafeModule {
  /** `fetch`: a pending transaction from the Transaction Service. */
  readonly fetch: FetchModule;
  /** `sign`: a Safe transaction signed with a YubiKey. */
  readonly sign: SignModule;
  /** `push`: a signature added to a pending transaction. */
  readonly push: PushModule;
}
