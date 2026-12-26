import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { GuardModule } from '#src/core/guard/guard.types.ts';
import type { HelpModule } from '#src/modules/help/help.types.ts';
import type { SafeModule } from '#src/modules/safe/safe.types.ts';
import type { SetupModule } from '#src/modules/setup/setup.types.ts';
import type { CommandIo } from '#src/core/terminal/terminal.types.ts';
import type { RunProgram } from '#src/shared/process/process.types.ts';
import type { PackageJson } from '#src/shared/version/version.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { UpdateModule } from '#src/modules/update/update.types.ts';
import type { YubiKeyModule } from '#src/core/yubikey/yubikey.types.ts';
import type { AddressModule } from '#src/modules/address/address.types.ts';
import type { VersionModule } from '#src/modules/version/version.types.ts';
import type { ConfigCommandsModule } from '#src/modules/config/config.types.ts';
import type { CompletionModule } from '#src/modules/completion/completion.types.ts';
import type { ConfigModule, ConfigSources } from '#src/core/config/config.types.ts';

/**
 * What the app module takes from the process: its streams and signals, its versions, randomness, the clock, where the
 * configuration comes from, the network, its own folder, and how it runs a program.
 */
export interface AppRuntime extends CommandIo {
  /** The parsed `package.json` of this package. */
  readonly packageJson: PackageJson;
  /** The running Node.js version (`process.versions.node`). */
  readonly nodeVersion: string;
  /** Source of randomness (`node:crypto` randomBytes in production). */
  readonly random: RandomBytes;
  /** The current time in milliseconds since the Unix epoch (`Date.now` in production). */
  readonly now: () => number;
  /** The environment, the home directory and the files the configuration is read from and written to. */
  readonly configSources: ConfigSources;
  /** The network (`fetch` in production), for the Safe services, the Esplora server and the npm registry. */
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

/** The loader of every feature module, given by the root module; `app.route.ts` hands each to its route. */
export interface AppModules {
  /** `ykwallet setup`. */
  readonly setup: Loader<SetupModule>;
  /** `ykwallet config …`. */
  readonly config: Loader<ConfigCommandsModule>;
  /** `ykwallet update`. */
  readonly update: Loader<UpdateModule>;
  /** `ykwallet completion …`. */
  readonly completion: Loader<CompletionModule>;
  /** `ykwallet address`. */
  readonly address: Loader<AddressModule>;
  /** `ykwallet safe …`. */
  readonly safe: Loader<SafeModule>;
  /** `ykwallet btc …`. */
  readonly btc: Loader<BtcModule>;
  /** `ykwallet --help`, at every level. */
  readonly help: Loader<HelpModule>;
  /** `ykwallet --version`. */
  readonly version: Loader<VersionModule>;
}

/** The modules under the commands that use a card, each loaded once, when the first command that needs it runs. */
export interface AppInfrastructure {
  /** Finds, opens and unlocks YubiKeys. */
  readonly yubiKey: Loader<YubiKeyModule>;
  /** The settings of each card. */
  readonly config: Loader<ConfigModule>;
  /** The PIN guards. */
  readonly guards: Loader<GuardModule>;
  /** Destroys what the loaded modules keep for the run: the sealed copy of the settings. */
  readonly cleanUp: () => void;
}
