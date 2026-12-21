import type { HttpRequestInit } from '#src/shared/http/http.types.ts';
import type { ConfigFile, ConfigSources } from '#src/core/config/config.types.ts';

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
  | { readonly respond: (init: HttpRequestInit) => { readonly status: number; readonly body: string } };

/** One request the fake HTTP received. */
export interface RecordedRequest {
  readonly url: string;
  readonly init: HttpRequestInit;
}

/** How the fake configuration sources are set up; every part has a default. */
export interface FakeConfigOptions {
  /** The configuration file's content: a value written as JSON, or raw text. No file when left out. */
  readonly config?: unknown;
  /** The process environment (default empty). */
  readonly environment?: Readonly<Record<string, string | undefined>>;
}

/** A configuration with every setting filled in, online. */
export type FakeConfigSettings = Omit<ConfigFile, 'encryptionPrompt' | 'mode' | 'queueService'> & {
  readonly mode: 'online';
  readonly queueService: string;
};

/** Fake configuration sources, and where the configuration file is. */
export interface FakeConfig {
  readonly sources: ConfigSources;
  /** The configuration path the config module should read, under the fake home directory. */
  readonly configPath: string;
  /** The configuration file's current text, as last written; `undefined` while there is none. */
  readonly text: () => string | undefined;
  /** The text of any file under the fake home; `undefined` while there is none. */
  readonly textAt: (path: string) => string | undefined;
  /** Writes a file under the fake home, as another program would. */
  readonly setText: (path: string, text: string) => void;
  /** Makes the next rename fail, as a full disk or a crash between two writes would. */
  readonly failNextRename: () => void;
}

/** A {@link FakeConfig} holding an encrypted file, and the record its card must hold. */
export interface FakeEncryptedConfig extends FakeConfig {
  /** The 64 bytes for the card's DO 0103: the file's key and digest. */
  readonly record: Buffer;
}
