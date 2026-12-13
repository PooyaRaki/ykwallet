import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** What the version module needs. */
export interface VersionModuleDependencies {
  /** Where the version is printed. */
  readonly stdout: TextOutput;
  /** Where an error is reported. */
  readonly stderr: TextOutput;
  /** The package's `package.json`, untrusted until parsed. */
  readonly packageJson: unknown;
}

/** The version module: prints the version. */
export interface VersionModule {
  /** Prints the version; refuses any argument. */
  readonly run: CommandHandler;
  /** Refuses any argument without printing. */
  readonly check: ArgumentsCheck;
}
