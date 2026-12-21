import type { NpmModule } from '#src/core/npm/npm.types.ts';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { Version } from '#src/shared/version/version.types.ts';
import type { CommandIo } from '#src/core/terminal/terminal.types.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** A published release of ykwallet, as the npm registry describes it. */
export interface Release {
  /** The version, always a plain `major.minor.patch`. */
  readonly version: string;
  /** When it was published, in milliseconds since the Unix epoch. */
  readonly publishedAt: number;
  /** The oldest Node.js it runs on. */
  readonly minimumNode: Version;
}

/** What `ykwallet update` is built from. */
export interface UpdateModuleDependencies extends CommandIo {
  /** Sends the request to the npm registry. */
  readonly http: HttpFetch;
  /** Checks and replaces the global install. */
  readonly npm: NpmModule;
  /** The current time in milliseconds since the Unix epoch. */
  readonly now: () => number;
  /** The running Node.js version. */
  readonly nodeVersion: string;
  /** The running copy's `package.json`, untrusted until parsed. */
  readonly packageJson: unknown;
  /** The folder that holds the running copy's `package.json`, with its links resolved. */
  readonly packageFolder: string;
  /** Reads a text file, to check the installed version after an update. */
  readonly readText: (path: string) => Promise<string>;
}

/** What `ykwallet update` ended with, when nothing failed. */
export interface UpdateResult {
  /** The version that was running. */
  readonly installed: string;
  /** The version installed now; the same one when there was no newer release. */
  readonly current: string;
}

/** The `update` module: its command, as its route registers it. */
export interface UpdateModule {
  /** Runs the command with the arguments after its path. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}
