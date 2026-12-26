import type { RouteEntry } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { Version, PackageJson } from '#src/shared/version/version.types.ts';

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
  readonly routes: readonly RouteEntry[];
}

/** What the CLI module is built from. */
export interface CliModuleDependencies {
  /** The parsed `package.json`: its `engines.node` names the oldest supported Node.js. */
  readonly packageJson: PackageJson;
  /** The running Node.js version (`process.versions.node`). */
  readonly nodeVersion: string;
  /** Where errors go. */
  readonly stderr: TextOutput;
  /** The top-level routes; one of them is the help route. */
  readonly routes: readonly RouteEntry[];
  /** Called when the command ends, whatever its outcome: destroys the decrypted settings the run kept sealed. */
  readonly cleanUp: () => void;
}

/** The `ykwallet` command line, ready to run. */
export interface CliModule {
  /** Refuses an unsupported Node.js, then routes the arguments after the script name; resolves the exit code. */
  readonly run: (args: readonly string[]) => Promise<number>;
}
