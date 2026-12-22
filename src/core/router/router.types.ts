import type { parseArgs } from 'node:util';
import type { ConnectivityMode } from '#src/shared/connectivity/connectivity.types.ts';

/** Runs a command with the arguments typed after its path, and resolves its exit code. */
export type CommandHandler = (args: readonly string[]) => Promise<number>;

/** Validates a command's arguments without running it: returns when they are valid, throws the command's error otherwise. */
export type ArgumentsCheck = (args: readonly string[]) => void;

/** An option of a command, as Tab completion suggests it. */
export interface RouteOption {
  /** The flag with its dashes, `--chain-id`. */
  readonly flag: string;
  /** Whether the next word is its value. */
  readonly doesTakeValue: boolean;
  /** What it does, in one line. */
  readonly summary: string;
}

/** A route that runs a command. */
export interface CommandRoute {
  /** Discriminates a command from a group. */
  readonly kind: 'command';
  /** The words that reach it: `['sign']`, or a flag's spellings, `['-V', '--version']`. */
  readonly names: readonly string[];
  /** Other spellings of the help route, accepted but never listed in a help text or suggested by Tab completion. */
  readonly aliases?: readonly string[];
  /** One line for the overview of its level. */
  readonly summary: string;
  /** The full help, for `<path> --help`; left out only by the help route itself. */
  readonly help?: string;
  /** The options the command takes, for Tab completion; left out when it takes none. */
  readonly options?: readonly RouteOption[];
  /**
   * The fixed words of each positional, in order, for Tab completion: `[[], ['max']]` for a free value, then `max`.
   * Left out when it has none.
   */
  readonly words?: readonly (readonly string[])[];
  /**
   * Set on a command that runs only online; left out when it runs in both modes. The CLI refuses it offline before it
   * runs, naming the command that switches, so no command checks the mode itself.
   */
  readonly mode?: Extract<ConnectivityMode, 'online'>;
  /**
   * Validates the arguments after the path without running the command. The CLI never checks the help route: it
   * refuses any word after a help flag itself, so that route's check is only a guard that refuses any word.
   */
  readonly check: ArgumentsCheck;
  /**
   * Runs the command with the arguments after the path. The help route alone is given, instead, the path whose help it
   * prints (`[]`, `['safe']`, `['safe', 'sign']`).
   */
  readonly run: CommandHandler;
}

/** A route that holds other routes, as `safe` holds `fetch`, `sign` and `push`. */
export interface GroupRoute {
  /** Discriminates a group from a command. */
  readonly kind: 'group';
  /** The words that reach it, `['safe']`. */
  readonly names: readonly string[];
  /** One line for the overview of its level. */
  readonly summary: string;
  /** The routes one level down. */
  readonly children: readonly Route[];
}

/** One node of the route tree. */
export type Route = CommandRoute | GroupRoute;

/** The typed words reached a route, or none at all. */
export interface RouteFound {
  /** Discriminates a match from an unknown word. */
  readonly kind: 'found';
  /** The deepest route reached; `undefined` when no word was given. */
  readonly route: Route | undefined;
  /** The words that reached it, as typed. */
  readonly path: readonly string[];
  /** The words after the path: a command's arguments. */
  readonly rest: readonly string[];
}

/** A typed word named no route at its level. */
export interface RouteUnknown {
  /** Discriminates an unknown word from a match. */
  readonly kind: 'unknown';
  /** The word, as typed. */
  readonly word: string;
  /** The path of the level it was typed at. */
  readonly path: readonly string[];
}

/** What resolving typed words against the route tree found. */
export type RouteMatch = RouteFound | RouteUnknown;

/** The options a command declares, keyed by the long flag without its dashes (`chain-id`), as `parseArgs` takes them. */
export type OptionTypes = Readonly<Record<string, 'string' | 'boolean'>>;

/** Options as typed, keyed by the flag with its dashes (`--signer`): the value, or `true` when none was given. */
export type ParsedOptions = Record<string, string | true>;

/** A command's arguments, read but not yet validated. */
export interface ParsedArguments {
  /** The words that are not options, in order. */
  readonly positionals: readonly string[];
  /** Every option typed, known or not. */
  readonly options: ParsedOptions;
}

/** A command's raw arguments with what is needed to read them. */
export interface CommandArguments {
  /** The arguments after the command's path, as typed. */
  readonly args: readonly string[];
  /** The options the command declares. */
  readonly options: OptionTypes;
  /** The command's path, for the `--help` hint of an error. */
  readonly path: readonly string[];
}

/** One word or part of a word as `parseArgs` reads it with `tokens: true`. */
export type Token = NonNullable<ReturnType<typeof parseArgs>['tokens']>[number];

/** A flag as `parseArgs` reads it. */
export type OptionToken = Extract<Token, { kind: 'option' }>;

/** The value read for one flag. */
export interface OptionValue {
  /** The value, or `true` when the flag has none. */
  readonly value: string | true;
  /** Whether the value was the next word, which is then not read again. */
  readonly takesNext: boolean;
}
