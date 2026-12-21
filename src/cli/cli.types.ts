import type { Route } from '#src/core/router/router.types.ts';
import type { Version } from '#src/shared/version/version.types.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { TextOutput, PromptContext } from '#src/core/terminal/terminal.types.ts';

/** The running Node.js and the oldest one the package supports. */
export interface NodeVersions {
  /** The running Node.js. */
  readonly current: Version;
  /** The oldest supported Node.js, from `engines.node` in `package.json`. */
  readonly minimum: Version;
}

/** Everything the router needs from the process. */
export interface CliDependencies {
  /** The arguments after the script name. */
  readonly args: readonly string[];
  /** Where an unknown word or a misplaced help flag is reported. */
  readonly stderr: TextOutput;
  /** The top-level routes; one of them is the help route. */
  readonly routes: readonly Route[];
  /** Holds the mode, read before a command that runs in one mode only. */
  readonly config: ConfigModule<PromptContext>;
}

/** What the CLI module is built from. */
export interface CliModuleDependencies {
  /** The parsed `package.json`: its `engines.node` names the oldest supported Node.js. */
  readonly packageJson: unknown;
  /** The running Node.js version (`process.versions.node`). */
  readonly nodeVersion: string;
  /** Where errors go. */
  readonly stderr: TextOutput;
  /** The top-level routes; one of them is the help route. */
  readonly routes: readonly Route[];
  /** Holds the mode, read before a command that runs in one mode only. */
  readonly config: ConfigModule<PromptContext>;
}

/** The `ykwallet` command line, ready to run. */
export interface CliModule {
  /** Refuses an unsupported Node.js, then routes the arguments after the script name; resolves the exit code. */
  readonly run: (args: readonly string[]) => Promise<number>;
}
