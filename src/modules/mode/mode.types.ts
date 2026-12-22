import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { TextOutput, PromptContext } from '#src/core/terminal/terminal.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** What the mode module is built from: the output streams and the configuration. */
export interface ModeModuleDependencies {
  /** The mode, as a sentence. */
  readonly stdout: TextOutput;
  /** Errors. */
  readonly stderr: TextOutput;
  /** Holds the mode. */
  readonly config: ConfigModule<PromptContext>;
}

/** The `mode` module: its command, as its route registers it. */
export interface ModeModule {
  /** Runs the command with the arguments after its path. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}
