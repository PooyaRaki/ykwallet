import type { CardAccess } from '#src/core/guard/guard.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { GuardedCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';

/** What the `ykwallet config` command is built from: stdout and the configuration. */
export interface ConfigCommandsDependencies {
  /** Where the command says it is done. */
  readonly stdout: TextOutput;
  /** The configuration it stores the API key in. */
  readonly config: ConfigModule;
}

/** The `ykwallet config` module: its one command, run with a YubiKey the PIN guard unlocked. */
export interface ConfigCommandsModule {
  /** `config api-key`: the Safe API key stored in the encrypted configuration. */
  readonly apiKey: GuardedCommand<CardAccess>;
}
