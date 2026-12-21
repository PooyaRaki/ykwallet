import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import type { ConnectivityMode } from '#src/shared/connectivity/connectivity.types.ts';

/** Reads and writes the configuration file (`node:fs/promises` in production, a fake in tests). */
export interface ConfigFiles {
  /** Reads a file as UTF-8 text; rejects with `code` `ENOENT` when there is no such file. */
  readonly readText: (path: string) => Promise<string>;
  /** Writes a file as UTF-8 text, replacing it. */
  readonly writeText: (path: string, text: string) => Promise<void>;
  /** Creates a folder and its missing parents; does nothing when it exists. */
  readonly makeDirectory: (path: string) => Promise<void>;
}

/** Where the configuration comes from: the process environment, the home directory and the files. */
export interface ConfigSources {
  /** The process environment: `XDG_CONFIG_HOME` and `YKWALLET_API_KEY` are read from it. */
  readonly environment: Readonly<Record<string, string | undefined>>;
  /** The user's home directory, for the default configuration folder `~/.config`. */
  readonly homeDirectory: string;
  /** Reads and writes the configuration file. */
  readonly files: ConfigFiles;
}

/** The settings read from the environment, validated; an empty variable counts as unset. */
export interface ConfigEnvironment {
  /** `YKWALLET_API_KEY`. */
  readonly apiKey: string | undefined;
}

/** The Bitcoin settings: the network the `btc` commands use, and the Esplora server of each network. */
export interface BitcoinConfig {
  /** The network of every Bitcoin command. */
  readonly network: BitcoinNetwork;
  /** Base URL of the Esplora API of each network, without a final `/`. */
  readonly esplora: Readonly<Record<BitcoinNetwork, string>>;
}

/** The validated configuration file. It holds no secret: the API key only comes from the environment. */
export interface ConfigFile {
  /** The language of the tool's text; `undefined` follows the system. */
  readonly language: Locale | undefined;
  /** Whether the Safe services may be contacted. */
  readonly mode: ConnectivityMode;
  /** Base URL of the Safe Transaction Service of each chain, keyed by the chain id in decimal, without a final `/`. */
  readonly txServices: Readonly<Record<string, string>>;
  /** Base URL of the Safe Queue Service, without a final `/`. */
  readonly queueService: string | undefined;
  /** The Bitcoin settings. */
  readonly bitcoin: BitcoinConfig;
}

/** The configuration: the file, where it is, and the API key from the environment. */
export interface AppConfig extends ConfigFile {
  /** The configuration file, which may not exist yet. */
  readonly path: string;
  /** `YKWALLET_API_KEY`, sent as `Authorization: Bearer <key>` to the Safe services. */
  readonly apiKey: string | undefined;
}

/** The configuration of `ykwallet`, for the commands that need one. */
export interface ConfigModule {
  /**
   * Reads and validates the configuration. It is read only when a command asks, so a missing or broken file never
   * stops a command that does not need it.
   */
  readonly load: () => Promise<AppConfig>;
  /**
   * Changes the configuration file: reads it (the defaults when there is none), applies `change`, validates the
   * result and writes it, creating its folder when needed.
   */
  readonly update: (change: (file: ConfigFile) => ConfigFile) => Promise<AppConfig>;
}

/** The language setting, read on its own before any text is picked. */
export interface LanguageModule {
  /** Reads the language; `undefined` when the file is missing or broken, or sets no supported language. */
  readonly load: () => Promise<Locale | undefined>;
}
