import type { ContextCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { Wallet, BlockedWallet } from '#src/core/wallet/wallet.types.ts';

/** What the `ykwallet config` commands are built from: stdout. */
export interface ConfigCommandsDependencies {
  /** Where a command says it is done. */
  readonly stdout: TextOutput;
}

/** The `ykwallet config` module: its commands. */
export interface ConfigCommandsModule {
  /** `config api-key`: the Safe API key stored in the settings. */
  readonly apiKey: ContextCommand<Wallet>;
  /** `config unblock-pin`: a new user PIN in place of a blocked one. */
  readonly unblockPin: ContextCommand<BlockedWallet>;
}
