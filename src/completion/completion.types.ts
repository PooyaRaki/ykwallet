import type { RouteOption } from '#src/core/router/router.types.ts';
import type { Shell } from '#src/modules/completion/completion.types.ts';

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
  /** The flags suggested after the options of the path: help, and at the top the version. */
  readonly general: readonly Suggestion[];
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
