import { z } from 'zod';
import { isAbsolute } from 'node:path';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';
import type { ConnectivityMode } from '#src/shared/connectivity/connectivity.types.ts';
import type { ConfigFile, BitcoinConfig, ConfigEnvironment } from '#src/core/config/config.types.ts';
import {
  MODE,
  URL_SCHEME,
  LOOPBACK_HOSTS,
  API_KEY_PATTERN,
  DEFAULT_ESPLORA,
  API_KEY_VARIABLE,
  CHAIN_ID_PATTERN,
  TRAILING_SLASHES,
  CONFIG_HOME_VARIABLE,
} from '#src/core/config/config.constants.ts';

/** An API key from the environment: it goes into an HTTP header as it is. */
const apiKeySchema = z.string().regex(API_KEY_PATTERN, { message: CONFIG_MESSAGES.apiKeyFormat });

/** An environment variable that may be unset; an empty one counts as unset. */
const optionalVariableSchema = z
  .string()
  .optional()
  .transform((value) => (value === '' ? undefined : value));

/** A service base URL: https, or plain http to this machine only; transformed to have no final `/`. */
export const serviceUrlSchema: z.ZodType<string, string> = z
  .url({ message: CONFIG_MESSAGES.serviceUrl })
  .refine(
    (value) => {
      // Zod runs this check even after `z.url` failed, so text that is no URL must not throw here.
      const url = URL.parse(value);
      return (
        url?.protocol === URL_SCHEME.HTTPS || (url?.protocol === URL_SCHEME.HTTP && LOOPBACK_HOSTS.has(url.hostname))
      );
    },
    { message: CONFIG_MESSAGES.serviceUrl },
  )
  .transform((value) => value.replace(TRAILING_SLASHES, ''));

/** The connectivity mode, in the file and on the command line. */
export const modeSchema: z.ZodType<ConnectivityMode, unknown> = z.enum([MODE.OFFLINE, MODE.ONLINE], {
  message: CONFIG_MESSAGES.modeFormat,
});

/** A chain id as text (the configuration's keys, the command line), transformed to a number. */
export const chainIdSchema: z.ZodType<number, unknown> = z
  .string()
  .regex(CHAIN_ID_PATTERN, { message: CONFIG_MESSAGES.chainIdFormat })
  .transform(Number)
  .pipe(z.number().max(Number.MAX_SAFE_INTEGER, { message: CONFIG_MESSAGES.chainIdFormat }));

/**
 * The Bitcoin section of the configuration file. Every key may be left out: an absent section, network or URL takes
 * its default (mainnet, and mempool.space for each network). Unknown keys fail.
 */
export const bitcoinConfigSchema: z.ZodType<BitcoinConfig, unknown> = z.strictObject({
  network: z
    .enum([BITCOIN_NETWORK.MAINNET, BITCOIN_NETWORK.SIGNET], { message: CONFIG_MESSAGES.bitcoinNetworkFormat })
    .default(BITCOIN_NETWORK.MAINNET),
  esplora: z
    .strictObject({
      mainnet: serviceUrlSchema.default(DEFAULT_ESPLORA.mainnet),
      signet: serviceUrlSchema.default(DEFAULT_ESPLORA.signet),
    })
    .prefault({}),
});

/**
 * The configuration file. Unknown keys fail, so a typo is caught instead of silently ignored, and an `apiKey` fails with
 * its own message: a secret does not belong in a plain file.
 */
export const configFileSchema: z.ZodType<ConfigFile, unknown> = z
  .strictObject({
    mode: modeSchema.default(MODE.OFFLINE),
    txServices: z.record(z.string().regex(CHAIN_ID_PATTERN), serviceUrlSchema).default({}),
    queueService: serviceUrlSchema.optional(),
    bitcoin: bitcoinConfigSchema.prefault({}),
    apiKey: z.never({ message: CONFIG_MESSAGES.apiKeyInFile }).optional(),
  })
  .transform((config) => ({
    mode: config.mode,
    txServices: config.txServices,
    queueService: config.queueService,
    bitcoin: config.bitcoin,
  }));

/** The environment variables the configuration reads; the others are ignored. */
export const configEnvironmentSchema: z.ZodType<ConfigEnvironment, unknown> = z
  .object({
    [CONFIG_HOME_VARIABLE]: optionalVariableSchema,
    [API_KEY_VARIABLE]: optionalVariableSchema.pipe(apiKeySchema.optional()),
  })
  .transform((environment) => {
    const configHome = environment[CONFIG_HOME_VARIABLE];
    return {
      configHome: configHome !== undefined && isAbsolute(configHome) ? configHome : undefined,
      apiKey: environment[API_KEY_VARIABLE],
    };
  });
