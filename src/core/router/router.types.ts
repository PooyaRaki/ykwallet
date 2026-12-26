import type { parseArgs } from 'node:util';
import type { Loader } from '#src/shared/async/async.types.ts';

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
   * Loads the command's module and runs it with the arguments after the path. The help route alone is given, instead,
   * the path whose help it prints (`[]`, `['safe']`, `['safe', 'sign']`).
   */
  readonly run: CommandHandler;
  /** `true` when {@link RouteGuard} runs before the command; left out when nothing does. */
  readonly isGuarded?: true;
}

/** A command that runs with a context it is given, such as a wallet; it does not know who gives it. */
export interface ContextCommand<Context> {
  /** Validates the arguments after the path; called before `run`. */
  readonly check: ArgumentsCheck;
  /** Runs the command with those arguments and the context. It writes its own result and throws when it fails. */
  readonly run: (args: readonly string[], context: Context) => Promise<void>;
}

/** What stands in front of a command: it lets the command run, with a context, or stops it. */
export interface RouteGuard<Context> {
  /** Runs the command once the guard lets it, and resolves the exit code. */
  readonly run: (args: readonly string[], command: ContextCommand<Context>) => Promise<number>;
}

/** Builds the guard that gives a command the context its arguments ask for; `choose` reads them. */
export type RouteGuardFor<Choice, Context> = (choose: (args: readonly string[]) => Choice) => RouteGuard<Context>;

/**
 * A command route that needs a context only its guard can give. It is not a {@link Route}: the route tree takes it
 * only through `guardRoute`, so it cannot be registered without its guard.
 */
export interface GuardedRoute<Context> extends Omit<CommandRoute, 'run' | 'isGuarded'> {
  /** Loads the command, when it is about to run. */
  readonly load: Loader<ContextCommand<Context>>;
}

/** A route that holds other routes, as `safe` holds `fetch`, `sign` and `push`. */
export interface GroupRoute {
  /** Discriminates a group from a command. */
  readonly kind: 'group';
  /** One line for the overview of its level. */
  readonly summary: string;
  /** The routes one level down. */
  readonly children: readonly RouteEntry[];
}

/** What some words reach: a command or a group. It holds text and flags only; the command's code loads when it runs. */
export type Route = CommandRoute | GroupRoute;

/** A place in the route tree: the words that reach a route, and how to load it once they are typed. */
export interface LazyRoute<R extends Route = Route> {
  /** The words that reach it: `['sign']`, or a flag's spellings, `['-v', '--version']`. */
  readonly names: readonly string[];
  /** Loads the route, for its help, its line in an overview, or to run it. */
  readonly load: Loader<R>;
}

/** The place of the help route, reached by the help flags. The tree has exactly one, at the top. */
export interface HelpEntry extends LazyRoute<CommandRoute> {
  /** Tells it from every other entry. */
  readonly isHelp: true;
  /** Other spellings of its flags, accepted but never listed in a help text or suggested by Tab completion. */
  readonly aliases: readonly string[];
}

/** One entry of the route tree. */
export type RouteEntry = LazyRoute | HelpEntry;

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
