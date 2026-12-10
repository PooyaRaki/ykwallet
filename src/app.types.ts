import type { CommandIo } from '#src/core/terminal/terminal.types.ts';
import type { ConfigSources } from '#src/core/config/config.types.ts';
import type { HttpFetch } from '#src/core/safe-api/safe-api.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';

/**
 * What the app module takes from the process: its streams and signals, its versions, randomness, the clock, where the
 * configuration comes from, and the network.
 */
export interface AppRuntime extends CommandIo {
  /** The parsed `package.json` of this package. */
  readonly packageJson: unknown;
  /** The running Node.js version (`process.versions.node`). */
  readonly nodeVersion: string;
  /** Source of randomness (`node:crypto` randomBytes in production). */
  readonly random: RandomBytes;
  /** The current time in milliseconds since the Unix epoch (`Date.now` in production). */
  readonly now: () => number;
  /** The environment, the home directory and the files the configuration is read from and written to. */
  readonly configSources: ConfigSources;
  /** The network (`fetch` in production), for the Safe services in online mode. */
  readonly http: HttpFetch;
}
