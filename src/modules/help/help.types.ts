import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { RouteEntry, ArgumentsCheck, CommandHandler } from '#src/core/router/router.types.ts';

/** What the help module needs. */
export interface HelpModuleDependencies {
  /** Where the help is printed. */
  readonly stdout: TextOutput;
  /** Where an error is reported. */
  readonly stderr: TextOutput;
  /** The top-level routes, read when help runs: the tree holds the help route itself, so it is built after it. */
  readonly routes: () => readonly RouteEntry[];
}

/** The help module: prints the help of a path. */
export interface HelpModule {
  /**
   * Prints the help of the path it is given (`[]`, `['safe']`, `['safe', 'sign']`). Unlike every other command, it gets
   * that path, not the words after its own.
   */
  readonly run: CommandHandler;
  /** Refuses any argument: help takes none of its own. The CLI never calls it; it guards any other caller. */
  readonly check: ArgumentsCheck;
}

/** One line under "Commands" in an overview. */
export interface CommandSummary {
  /** The word that reaches the route. */
  readonly name: string;
  /** What it does, in one line. */
  readonly summary: string;
}

/** One line under "Options" in an overview. */
export interface OptionSummary {
  /** The flag's spellings, `-h` and `--help`. */
  readonly names: readonly string[];
  /** What it does, in one line. */
  readonly summary: string;
}
