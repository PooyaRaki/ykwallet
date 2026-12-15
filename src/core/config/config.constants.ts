import type { ConfigFile } from '#src/core/config/config.types.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';

/** A chain id as written in the configuration and on the command line: decimal digits without a leading zero. */
export const CHAIN_ID_PATTERN = /^[1-9][0-9]*$/u;

/** The environment variable naming the configuration folder; `~/.config` when it is unset or empty. */
export const CONFIG_HOME_VARIABLE = 'XDG_CONFIG_HOME';

/** The default configuration folder, inside the home directory. */
export const DEFAULT_CONFIG_HOME = '.config';

/** The configuration file, inside the configuration folder. */
export const CONFIG_FILE: readonly string[] = ['ykwallet', 'config.json'];

/** An API key: visible ASCII characters, no spaces, so it fits in an HTTP header as it is. */
export const API_KEY_PATTERN = /^[\x21-\x7e]+$/u;

/** The environment variable holding the API key; the configuration file refuses one. */
export const API_KEY_VARIABLE = 'YKWALLET_API_KEY';

/** The connectivity modes. */
export const MODE = { OFFLINE: 'offline', ONLINE: 'online' } as const;

/** The Esplora server of each Bitcoin network when the configuration names none. */
export const DEFAULT_ESPLORA: Readonly<Record<BitcoinNetwork, string>> = {
  mainnet: 'https://mempool.space/api',
  signet: 'https://mempool.space/signet/api',
};

/** The configuration when there is no file: offline, no Safe service, Bitcoin mainnet on the default Esplora. */
export const DEFAULT_CONFIG_FILE: ConfigFile = {
  mode: MODE.OFFLINE,
  txServices: {},
  queueService: undefined,
  bitcoin: { network: BITCOIN_NETWORK.MAINNET, esplora: DEFAULT_ESPLORA },
};

/** Spaces per indentation level of the configuration file the tool writes. */
export const CONFIG_JSON_INDENT = 2;

/** The error code of a missing file. */
export const FILE_NOT_FOUND = 'ENOENT';

/** The only hosts a service may be reached at over plain `http`: this machine. */
export const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The URL schemes a service may use. */
export const URL_SCHEME = { HTTPS: 'https:', HTTP: 'http:' } as const;

/** Slashes at the end of a base URL, dropped so paths can be appended. */
export const TRAILING_SLASHES = /\/+$/u;
