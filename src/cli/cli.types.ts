import type { Version } from '#src/shared/version/version.types.ts';
import type { CliCommand, TextOutput } from '#src/core/terminal/terminal.types.ts';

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
  /** The package version, for `--version`. */
  readonly version: string;
  /** Where help and the version go. */
  readonly stdout: TextOutput;
  /** Where errors go. */
  readonly stderr: TextOutput;
  /** The subcommands, in the order the overview lists them. */
  readonly commands: readonly CliCommand[];
}

/** A subcommand as the overview lists it. */
export interface CommandSummary {
  /** What the user types after `ykwallet`. */
  readonly name: string;
  /** One line on what it does. */
  readonly summary: string;
}

/** What the CLI module is built from. */
export interface CliModuleDependencies {
  /** The parsed `package.json`: its `version` for `--version`, its `engines.node` for the oldest supported Node.js. */
  readonly packageJson: unknown;
  /** The running Node.js version (`process.versions.node`). */
  readonly nodeVersion: string;
  /** Where help and the version go. */
  readonly stdout: TextOutput;
  /** Where errors go. */
  readonly stderr: TextOutput;
  /** The subcommands, in the order the overview lists them. */
  readonly commands: readonly CliCommand[];
}

/** The `ykwallet` command line, ready to run. */
export interface CliModule {
  /** Refuses an unsupported Node.js, then routes the arguments after the script name; resolves the exit code. */
  readonly run: (args: readonly string[]) => Promise<number>;
}
