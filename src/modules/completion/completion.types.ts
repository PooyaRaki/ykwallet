import type { ReadText } from '#src/shared/files/files.types.ts';
import type { CommandIo } from '#src/core/terminal/terminal.types.ts';
import type { SHELL } from '#src/modules/completion/completion.constants.ts';
import type { ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** A shell with a completion script. */
export type Shell = (typeof SHELL)[keyof typeof SHELL];

/** The settings read from the environment. */
export interface ShellEnvironment {
  /** The shell `SHELL` names; `undefined` when it is unset or another shell. */
  readonly shell: Shell | undefined;
  /** `ZDOTDIR`, when it is an absolute path. */
  readonly zshFolder: string | undefined;
}

/** What `ykwallet completion install` is built from. */
export interface CompletionModuleDependencies extends CommandIo {
  /** The process environment: `SHELL` and `ZDOTDIR` are read from it. */
  readonly environment: Readonly<Record<string, string | undefined>>;
  /** The user's home directory, which holds the startup files. */
  readonly homeDirectory: string;
  /** The operating system, as `process.platform` names it. */
  readonly platform: string;
  /** The folder that holds the running copy's `package.json`, with its links resolved. */
  readonly packageFolder: string;
  /** Reads the completion script and the startup file. */
  readonly readText: ReadText;
  /** Adds text at the end of the startup file, creating it when there is none. */
  readonly appendText: (path: string, text: string) => Promise<void>;
}

/** What `ykwallet completion install` ended with, when nothing failed. */
export interface CompletionInstallResult {
  /** The shell Tab completion is set up for. */
  readonly shell: Shell;
  /** The startup file that loads it. */
  readonly startupFile: string;
  /** Whether the file already loaded it, so nothing was changed. */
  readonly wasInstalled: boolean;
}

/** The `completion` module: the command of `ykwallet completion install`, as its route registers it. */
export interface CompletionModule {
  /** Runs the command with the arguments after its path. */
  readonly run: CommandHandler;
  /** Validates those arguments without running the command. */
  readonly check: ArgumentsCheck;
}
