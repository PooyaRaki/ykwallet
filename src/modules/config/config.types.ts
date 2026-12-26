import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import type { ContextCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';

/** What the `ykwallet config` command is built from: stdout. */
export interface ConfigCommandsDependencies {
  /** Where the command says it is done. */
  readonly stdout: TextOutput;
}

/** The `ykwallet config` module: its one command. */
export interface ConfigCommandsModule {
  /** `config api-key`: the Safe API key stored in the settings. */
  readonly apiKey: ContextCommand<Wallet>;
}
