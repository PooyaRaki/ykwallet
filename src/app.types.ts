import type { CommandIo } from '#src/core/terminal/terminal.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';

/** What the app module takes from the process: its streams and signals, its versions, randomness and the clock. */
export interface AppRuntime extends CommandIo {
  /** The parsed `package.json` of this package. */
  readonly packageJson: unknown;
  /** The running Node.js version (`process.versions.node`). */
  readonly nodeVersion: string;
  /** Source of randomness (`node:crypto` randomBytes in production). */
  readonly random: RandomBytes;
  /** The current time in milliseconds since the Unix epoch (`Date.now` in production). */
  readonly now: () => number;
}
