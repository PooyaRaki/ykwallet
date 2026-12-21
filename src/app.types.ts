import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { HelpModule } from '#src/modules/help/help.types.ts';
import type { ModeModule } from '#src/modules/mode/mode.types.ts';
import type { SafeModule } from '#src/modules/safe/safe.types.ts';
import type { SetupModule } from '#src/modules/setup/setup.types.ts';
import type { CommandIo } from '#src/core/terminal/terminal.types.ts';
import type { ConfigSources } from '#src/core/config/config.types.ts';
import type { RunProgram } from '#src/shared/process/process.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { UpdateModule } from '#src/modules/update/update.types.ts';
import type { AddressModule } from '#src/modules/address/address.types.ts';
import type { VersionModule } from '#src/modules/version/version.types.ts';
import type { ConfigCommandsModule } from '#src/modules/config/config.types.ts';
import type { CompletionModule } from '#src/modules/completion/completion.types.ts';

/**
 * What the app module takes from the process: its streams and signals, its versions, randomness, the clock, where the
 * configuration comes from, the network, its own folder, and how it runs a program.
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
  /** The network (`fetch` in production), for the Safe services, the Esplora server and the npm registry in online
   * mode. */
  readonly http: HttpFetch;
  /** The operating system, as `process.platform` names it. */
  readonly platform: string;
  /** The folder that holds the running copy's `package.json`, with its links resolved. */
  readonly packageFolder: string;
  /** Runs a program and waits for it: only npm, for `ykwallet update`. */
  readonly runProgram: RunProgram;
  /** Adds UTF-8 text at the end of a file, creating it when there is none: only a shell's startup file. */
  readonly appendText: (path: string, text: string) => Promise<void>;
  /** Resolves every link in a path (`realpath` in production). */
  readonly realPath: (path: string) => Promise<string>;
}

/** Every feature module, built by the root module and registered as routes by `app.route.ts`. */
export interface AppModules {
  /** `ykwallet setup`. */
  readonly setup: SetupModule;
  /** `ykwallet mode`. */
  readonly mode: ModeModule;
  /** `ykwallet config …`. */
  readonly config: ConfigCommandsModule;
  /** `ykwallet update`. */
  readonly update: UpdateModule;
  /** `ykwallet completion …`. */
  readonly completion: CompletionModule;
  /** `ykwallet address`. */
  readonly address: AddressModule;
  /** `ykwallet safe …`. */
  readonly safe: SafeModule;
  /** `ykwallet btc …`. */
  readonly btc: BtcModule;
  /** `ykwallet --help`, at every level. */
  readonly help: HelpModule;
  /** `ykwallet --version`. */
  readonly version: VersionModule;
}
