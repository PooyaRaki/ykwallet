import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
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
  /** Moves a file over another in one step, replacing it. */
  readonly rename: (from: string, to: string) => Promise<void>;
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

/** The settings a person writes, plain or encrypted. */
export interface ConfigSettings {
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

/** The validated configuration as a command changes it. A plain file holds no secret: it refuses an API key. */
export interface ConfigFile extends ConfigSettings {
  /** `false` once the person chose never to be asked to encrypt a plain file; `undefined` otherwise. */
  readonly encryptionPrompt: boolean | undefined;
}

/** What an encrypted file holds once decrypted: the settings and, optionally, the API key. */
export interface ProtectedSettings extends ConfigSettings {
  /** The API key stored in the file; `YKWALLET_API_KEY` still wins over it. */
  readonly apiKey: string | undefined;
}

/** What private-use DO 0103 holds: the key that encrypts the file, and the digest of the file it last wrote. */
export interface ConfigKeyRecord {
  /** The 32-byte AES-256-GCM key; whoever holds the record zeroes it. */
  readonly key: Buffer;
  /** The SHA-256 of the encrypted file as written, so an edited or older copy is refused. */
  readonly digest: Buffer;
}

/**
 * An encrypted file's envelope: the format version, the card that holds its key, the language, and the ciphertext. The
 * language is readable because text is picked before the PIN can be typed; it is authenticated with the rest.
 */
export interface ConfigEnvelope {
  /** The envelope format. */
  readonly version: 1;
  /** Serial of the card whose DO 0103 holds the key, as 8 upper-case hex digits. */
  readonly card: string;
  /** The language of the tool's text, a readable copy of the encrypted setting; left out when none is set. */
  readonly language?: Locale | undefined;
  /** The 12-byte AES-GCM IV, in base64; new on every save. */
  readonly iv: string;
  /** The 16-byte AES-GCM authentication tag, in base64. */
  readonly tag: string;
  /** The encrypted JSON of the protected settings, in base64. */
  readonly data: string;
}

/** An encrypted configuration file: nothing but the envelope. */
export interface EncryptedConfigFile {
  /** The envelope. */
  readonly encrypted: ConfigEnvelope;
}

/** The configuration: the settings, where the file is, and the API key. */
export interface AppConfig extends ConfigFile {
  /** The configuration file, which may not exist yet. */
  readonly path: string;
  /**
   * The API key sent as `Authorization: Bearer <key>` to the Safe services: `YKWALLET_API_KEY`, or else the one stored
   * in an encrypted file.
   */
  readonly apiKey: string | undefined;
}

/** What the configuration file holds, read without the card. */
export type ConfigContent =
  | { readonly kind: 'plain'; readonly file: ConfigFile }
  | { readonly kind: 'encrypted'; readonly file: EncryptedConfigFile; readonly text: string };

/** An encrypted file as read: its envelope and its exact text, whose digest the card holds. */
export type EncryptedContent = Extract<ConfigContent, { readonly kind: 'encrypted' }>;

/** The configuration as read from the disk and the environment, before any card is involved. */
export interface ConfigDisk {
  /** The validated environment. */
  readonly environment: ConfigEnvironment;
  /** The configuration file, which may not exist yet. */
  readonly path: string;
  /** What the file holds; the defaults when there is none. */
  readonly content: ConfigContent;
}

/** A configuration read from the disk whose file is encrypted. */
export type EncryptedDisk = ConfigDisk & { readonly content: EncryptedContent };

/** Whether the file on disk is encrypted, read without the card. */
export type ConfigState = { readonly kind: 'plain' } | { readonly kind: 'encrypted'; readonly card: string };

/** The answer to "encrypt the configuration now?". */
export type EncryptionAnswer = 'yes' | 'not-now' | 'never';

/** Private-use DO 0103 of one card, inside a session whose user PIN is already verified. */
export interface ConfigKeySlot {
  /** Serial of the card, as 8 upper-case hex digits. */
  readonly serial: string;
  /** Reads the data object as the card holds it: empty when never written. The caller zeroes the result. */
  readonly read: () => Promise<Buffer>;
  /** Replaces the data object (an empty buffer clears it). The record is not modified; the caller zeroes it. */
  readonly write: (record: Buffer) => Promise<void>;
  /** Asks whether to replace a data object that already holds something; `false` keeps it. */
  readonly confirmReplace: () => Promise<boolean>;
}

/**
 * The card side of the encrypted configuration, implemented above this layer (`core/yubikey`). `Context` is what a
 * command already inside an interactive phase passes so no second raw terminal is opened.
 */
export interface ConfigKeyStore<Context> {
  /**
   * Runs `work` in one card session after asking for the user PIN once: on the card with `serial`, or on a card the
   * person picks when `serial` is undefined.
   */
  readonly open: <T>(
    serial: string | undefined,
    context: Context | undefined,
    work: (slot: ConfigKeySlot) => Promise<T>,
  ) => Promise<T>;
  /** Asks whether to encrypt a plain configuration; `undefined` without a terminal to ask on. */
  readonly offerEncryption: (context: Context | undefined) => Promise<EncryptionAnswer | undefined>;
}

/** What reading or writing the encrypted file needs besides the card. */
export interface EncryptedConfigIo {
  /** Reads and writes the file system. */
  readonly files: ConfigFiles;
  /** The configuration file. */
  readonly path: string;
  /** Source of the keys and IVs. */
  readonly random: RandomBytes;
}

/** What a configuration operation needs: the sources, the card, randomness and the run's sealed copy. */
export interface ConfigDependencies<Context> {
  /** The environment, the home directory and the file system. */
  readonly sources: ConfigSources;
  /** The card side. */
  readonly keyStore: ConfigKeyStore<Context>;
  /** Source of keys, IVs and the sealing of the cache. */
  readonly random: RandomBytes;
  /** The decrypted configuration of this run, sealed. */
  readonly cache: ProtectedSettingsCache;
}

/** Keeps the decrypted settings of one run sealed in memory. */
export interface ProtectedSettingsCache {
  /** Keeps a sealed copy of the JSON (not modified; the caller zeroes it). */
  readonly store: (json: Buffer) => void;
  /** The settings kept, or `undefined`. */
  readonly read: () => ProtectedSettings | undefined;
  /** Destroys the copy. */
  readonly clear: () => void;
}

/** What `decrypt` did. */
export interface DecryptResult {
  /** Whether an API key was stored: a plain file cannot keep it, so it must go back into `YKWALLET_API_KEY`. */
  readonly droppedApiKey: boolean;
}

/** The configuration of `ykwallet`, for the commands that need one. */
export interface ConfigModule<Context> {
  /**
   * Reads and validates the configuration. It is read only when a command asks, so a missing or broken file never
   * stops a command that does not need it. An encrypted file is unlocked once per run (card and PIN), then kept sealed
   * in memory.
   */
  readonly load: (context?: Context) => Promise<AppConfig>;
  /**
   * Changes the configuration: reads it (the defaults when there is none), applies `change`, validates the result and
   * writes it, creating its folder when needed. An encrypted file is written under a new key; a plain one is followed
   * by the offer to encrypt it.
   */
  readonly update: (change: (file: ConfigFile) => ConfigFile, context?: Context) => Promise<AppConfig>;
  /** Tells whether the file is encrypted, without the card. */
  readonly state: () => Promise<ConfigState>;
  /**
   * Refuses to sign with a card other than the one that holds the key of an encrypted configuration (one card per
   * configuration for now). Any card may sign when the configuration is plain.
   */
  readonly requireCard: (serial: string) => Promise<void>;
  /** Encrypts a plain configuration with a key stored on a card the person picks; returns that card's serial. */
  readonly encrypt: (context?: Context) => Promise<string>;
  /** Writes an encrypted configuration back as plain JSON and clears the key on the card. */
  readonly decrypt: (context?: Context) => Promise<DecryptResult>;
  /** Stores the API key in the configuration, which must be (or become) encrypted. */
  readonly setApiKey: (apiKey: string, context?: Context) => Promise<void>;
  /** Destroys the sealed copy kept for the run. */
  readonly destroy: () => void;
}

/** The language setting, read on its own before any text is picked. */
export interface LanguageModule {
  /** Reads the language; `undefined` when the file is missing or broken, or sets no supported language. */
  readonly load: () => Promise<Locale | undefined>;
}
