import type { ConfigSettings } from '#src/core/config/config.types.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';

/** A chain id as written in the configuration and on the command line: decimal digits without a leading zero. */
export const CHAIN_ID_PATTERN = /^[1-9][0-9]*$/u;

/** The environment variable naming the configuration folder; `~/.config` when it is unset or empty. */
export const CONFIG_HOME_VARIABLE = 'XDG_CONFIG_HOME';

/** The default configuration folder, inside the home directory. */
export const DEFAULT_CONFIG_HOME = '.config';

/** The tool's folder, inside the configuration folder. */
export const CONFIG_FOLDER = 'ykwallet';

/** The encrypted configuration of a card, inside the tool's folder: the prefix, the card's serial, the extension. */
export const CONFIG_FILE = { PREFIX: 'config-', EXTENSION: '.json' } as const;

/** The folder and file modes of the configuration: readable by their owner only, since it can hold an API key. */
export const PRIVATE_MODE = { FOLDER: 0o700, FILE: 0o600 } as const;

/** The language setting, inside the tool's folder; it stays plain, as it is read before any PIN is typed. */
export const LANGUAGE_FILE = 'language.json';

/** An API key: visible ASCII characters, no spaces, so it fits in an HTTP header as it is. */
export const API_KEY_PATTERN = /^[\x21-\x7e]+$/u;

/** The environment variable holding the API key; the configuration file refuses one. */
export const API_KEY_VARIABLE = 'YKWALLET_API_KEY';

/** The Esplora server of each Bitcoin network when the configuration names none. */
export const DEFAULT_ESPLORA: Readonly<Record<BitcoinNetwork, string>> = {
  mainnet: 'https://mempool.space/api',
  signet: 'https://mempool.space/signet/api',
};

/** The configuration when there is no file: no Safe service, Bitcoin mainnet on the default Esplora. */
export const DEFAULT_SETTINGS: ConfigSettings = {
  txServices: {},
  queueService: undefined,
  bitcoin: { network: BITCOIN_NETWORK.MAINNET, esplora: DEFAULT_ESPLORA },
};

/** Spaces per indentation level of the configuration file the tool writes. */
export const CONFIG_JSON_INDENT = 2;

/** The only hosts a service may be reached at over plain `http`: this machine. */
export const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The URL schemes a service may use. */
export const URL_SCHEME = { HTTPS: 'https:', HTTP: 'http:' } as const;

/** Slashes at the end of a base URL, dropped so paths can be appended. */
export const TRAILING_SLASHES = /\/+$/u;

/** Bytes of the AES-256-GCM key that encrypts the configuration file. */
export const CONFIG_KEY_BYTES = 32;

/** Bytes of the SHA-256 digest of the encrypted configuration file. */
export const CONFIG_DIGEST_BYTES = 32;

/** Bytes of the record the card holds: the key, then the digest of the file it last encrypted. */
export const CONFIG_KEY_RECORD_LENGTH: number = CONFIG_KEY_BYTES + CONFIG_DIGEST_BYTES;

/** The encrypted file format this tool writes and reads. */
export const CONFIG_ENVELOPE_VERSION = 1;

/** The file cipher, as `node:crypto` names it. */
export const CONFIG_CIPHER = 'aes-256-gcm';

/** Bytes of the AES-GCM IV; a new one on every save. */
export const CONFIG_IV_BYTES = 12;

/** Bytes of the AES-GCM authentication tag. */
export const CONFIG_TAG_BYTES = 16;

/** A card serial as the envelope records it: 8 upper-case hex digits. */
export const CARD_SERIAL_PATTERN = /^[0-9A-F]{8}$/u;

/** Added to the configuration file's path for the file a save writes before it replaces the old one. */
export const CONFIG_TEMP_SUFFIX = '.tmp';

/** Added to the configuration file's path when it is moved aside, as no card holds its key any more. */
export const CONFIG_OLD_SUFFIX = '.old';
