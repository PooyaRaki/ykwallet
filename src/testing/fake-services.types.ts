import type { HttpRequestInit } from '#src/shared/http/http.types.ts';
import type { FakeConfigKeySlot } from '#src/testing/fake-config-key-slot.ts';
import type {
  AppConfig,
  ConfigState,
  ConfigChange,
  ConfigSources,
  ConfigSettings,
} from '#src/core/config/config.types.ts';

/** What the fake HTTP answers one request with: a status and a body, or a failure to connect. */
export type FakeHttpAnswer =
  | {
      readonly status: number;
      readonly body: string;
      /** Bytes per chunk the body arrives in (default: all at once). */
      readonly chunkBytes?: number;
      /** Thrown once the body has arrived, as a connection that drops would. */
      readonly bodyError?: Error;
    }
  | { readonly error: Error }
  /** Answers from the request itself, as a server that echoes what it was sent would. */
  | { readonly respond: (init: HttpRequestInit, url: string) => { readonly status: number; readonly body: string } };

/** One request the fake HTTP received. */
export interface RecordedRequest {
  readonly url: string;
  readonly init: HttpRequestInit;
}

/** How the fake configuration sources are set up; every part has a default. */
export interface FakeConfigOptions {
  /** The settings the file holds, valid or not, encrypted with a key on the fake card. No file when left out. */
  readonly config?: unknown;
  /** The file's raw text instead, as a person or another program would write it. */
  readonly text?: string;
  /** Serial of the card that holds the key (default: random). */
  readonly serial?: string;
  /** The process environment (default empty). */
  readonly environment?: Readonly<Record<string, string | undefined>>;
}

/** The configuration module with one unlocked card given to every call. */
export interface BoundConfig {
  /** Loads the card's configuration. */
  readonly load: () => Promise<AppConfig>;
  /** Changes it. */
  readonly update: (change: ConfigChange) => Promise<AppConfig>;
  /** Stores the API key in it. */
  readonly setApiKey: (apiKey: string) => Promise<void>;
  /** Tells what is on the disk for a card; by default the given one. */
  readonly state: (serial?: string) => Promise<ConfigState>;
  /** Deletes the file of a card; by default the given one. */
  readonly remove: (serial?: string) => Promise<ConfigState>;
  /** Destroys the sealed copy kept for the run. */
  readonly destroy: () => void;
}

/** A configuration with every setting filled in. */
export type FakeConfigSettings = Omit<ConfigSettings, 'queueService'> & {
  readonly queueService: string;
};

/** Fake configuration sources, and where the configuration file is. */
export interface FakeConfig {
  readonly sources: ConfigSources;
  /** The configuration path the config module should read, under the fake home directory. */
  readonly configPath: string;
  /** The configuration file's current text, as last written; `undefined` while there is none. */
  readonly text: () => string | undefined;
  /** The card that holds the file's key. */
  readonly slot: FakeConfigKeySlot;
  /** The settings as saved, decrypted; `undefined` while there is no file. */
  readonly settings: () => unknown;
  /** The text of any file under the fake home; `undefined` while there is none. */
  readonly textAt: (path: string) => string | undefined;
  /** Writes a file under the fake home, as another program would. */
  readonly setText: (path: string, text: string) => void;
  /** Makes the next rename fail, as a full disk or a crash between two writes would. */
  readonly failNextRename: () => void;
  /** Makes the next read fail, as a disk error would. */
  readonly failNextRead: () => void;
  /** Makes the next deletion fail, as a folder that is read-only would. */
  readonly failNextRemoval: () => void;
}
