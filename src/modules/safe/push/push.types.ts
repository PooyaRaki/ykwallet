import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { CommandIo, PromptContext } from '#src/core/terminal/terminal.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** What the push module is built from: the terminal, the streams, the signals, the configuration and the network. */
export interface PushModuleDependencies extends CommandIo {
  /** Whether `ykwallet` may go online, where the Safe services are, and the API key. */
  readonly config: ConfigModule<PromptContext>;
  readonly http: HttpFetch;
}

/** The `push` module: its command, as its route registers it. */
export interface PushModule {
  /** Runs the command with the arguments after its path. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}
