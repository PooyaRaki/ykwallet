import type { TextOutput } from '#src/terminal/terminal.types.ts';
import type { Version } from '#src/shared/version/version.types.ts';

/** The name of a `yksafe` subcommand. */
export type CommandName = 'setup' | 'sign' | 'address';

/** Runs one subcommand with the arguments after its name, and resolves its exit code. */
export type CommandRunner = (args: readonly string[]) => Promise<number>;

/** A subcommand of `yksafe`, as the router lists, explains and runs it. */
export interface CliCommand {
  /** What the user types after `yksafe`. */
  readonly name: CommandName;
  /** One line for the overview. */
  readonly summary: string;
  /** The full help, for `yksafe help <name>` and `yksafe <name> --help`. */
  readonly help: string;
  /** Runs the command. */
  readonly run: CommandRunner;
}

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
  /** What the user types after `yksafe`. */
  readonly name: string;
  /** One line on what it does. */
  readonly summary: string;
}
