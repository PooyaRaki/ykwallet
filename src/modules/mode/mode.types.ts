import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';

/** What the mode module is built from: the output streams and the configuration. */
export interface ModeModuleDependencies {
  /** The mode, as a sentence. */
  readonly stdout: TextOutput;
  /** Errors. */
  readonly stderr: TextOutput;
  /** Holds the mode. */
  readonly config: ConfigModule;
}
