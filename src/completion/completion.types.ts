import type { RouteOption } from '#src/core/router/router.types.ts';
import type { SHELL } from '#src/completion/completion.constants.ts';

/** A shell with a completion script. */
export type Shell = (typeof SHELL)[keyof typeof SHELL];

/** A word Tab suggests. */
export interface Suggestion {
  /** The word. */
  readonly word: string;
  /** What it does, in one line; zsh shows it. */
  readonly summary: string;
}

/** What may follow one path of the route tree. */
export interface CompletionLevel {
  /** The path: `[]` for the top, `['safe', 'sign']` for a command. */
  readonly path: readonly string[];
  /** The commands one level down; empty for a command. */
  readonly commands: readonly Suggestion[];
  /** The options a command takes; empty for a group. */
  readonly options: readonly RouteOption[];
  /** The flags that work only straight after the path: help, and at the top the version. */
  readonly alone: readonly Suggestion[];
  /** The fixed words of each positional, in order; an empty list for a free value. */
  readonly words: readonly (readonly string[])[];
}

/** A completion script, as a file of the package. */
export interface CompletionFile {
  /** The shell it is for. */
  readonly shell: Shell;
  /** Its path inside `dist/`, with `/` separators. */
  readonly name: string;
  /** Its content. */
  readonly source: string;
}
