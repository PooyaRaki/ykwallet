import { z } from 'zod';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';
import type { ConnectivityMode } from '#src/shared/connectivity/connectivity.types.ts';
import type {
  ConfigFile,
  BitcoinConfig,
  ConfigEnvironment,
  ProtectedSettings,
  EncryptedConfigFile,
} from '#src/core/config/config.types.ts';
import {
  MODE,
  URL_SCHEME,
  LOOPBACK_HOSTS,
  API_KEY_PATTERN,
  CONFIG_IV_BYTES,
  DEFAULT_ESPLORA,
  API_KEY_VARIABLE,
  CHAIN_ID_PATTERN,
  CONFIG_TAG_BYTES,
  TRAILING_SLASHES,
  CARD_SERIAL_PATTERN,
  CONFIG_ENVELOPE_VERSION,
} from '#src/core/config/config.constants.ts';

/** An environment variable that may be unset; an empty one counts as unset. */
const optionalVariableSchema = z
  .string()
  .optional()
  .transform((value) => (value === '' ? undefined : value));

/** A service base URL: https, or plain http to this machine only; transformed to have no final `/`. */
const serviceUrl: z.ZodType<string, string> = z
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
const mode: z.ZodType<ConnectivityMode, unknown> = z.enum([MODE.OFFLINE, MODE.ONLINE], {
  message: CONFIG_MESSAGES.modeFormat,
});

/** An API key, from the environment or typed: it goes into an HTTP header as it is. */
const apiKey: z.ZodType<string, string> = z.string().regex(API_KEY_PATTERN, { message: CONFIG_MESSAGES.apiKeyFormat });

/** The language, in a plain file and in the readable part of an encrypted one. */
const language = z.enum(LOCALES, { message: CONFIG_MESSAGES.languageFormat(LOCALES.join(', ')) });

/**
 * The Bitcoin section. Every key may be left out: an absent section, network or URL takes its default (mainnet, and
 * mempool.space for each network). Unknown keys fail.
 */
const bitcoin: z.ZodType<BitcoinConfig, unknown> = z.strictObject({
  network: z
    .enum([BITCOIN_NETWORK.MAINNET, BITCOIN_NETWORK.SIGNET], { message: CONFIG_MESSAGES.bitcoinNetworkFormat })
    .default(BITCOIN_NETWORK.MAINNET),
  esplora: z
    .strictObject({
      mainnet: serviceUrl.default(DEFAULT_ESPLORA.mainnet),
      signet: serviceUrl.default(DEFAULT_ESPLORA.signet),
    })
    .prefault({}),
});

/** The settings every configuration holds, plain or encrypted, with their defaults. */
const settingsShape = {
  language: language.optional(),
  mode: mode.default(MODE.OFFLINE),
  txServices: z.record(z.string().regex(CHAIN_ID_PATTERN), serviceUrl).default({}),
  queueService: serviceUrl.optional(),
  bitcoin: bitcoin.prefault({}),
};

/**
 * Base64 of exactly `bytes` bytes (any length when `bytes` is undefined, but never empty).
 *
 * @param {string} field - The envelope field, named in the error.
 * @param {number} [bytes] - The decoded size the field must have.
 *
 * @returns {z.ZodType<string, unknown>} The schema of that field.
 */
function base64Field(field: string, bytes?: number): z.ZodType<string, unknown> {
  return z.base64({ message: CONFIG_MESSAGES.envelopeField(field) }).refine((value) => {
    const { length } = Buffer.from(value, 'base64');
    return bytes === undefined ? length > 0 : length === bytes;
  }, CONFIG_MESSAGES.envelopeField(field));
}

/** A service base URL: https, or plain http to this machine only; transformed to have no final `/`. */
export const serviceUrlSchema: z.ZodType<string, string> = serviceUrl;

/** The connectivity mode, in the file and on the command line. */
export const modeSchema: z.ZodType<ConnectivityMode, unknown> = mode;

/** An API key, from the environment or typed: it goes into an HTTP header as it is. */
export const apiKeySchema: z.ZodType<string, string> = apiKey;

/** A chain id as text (the configuration's keys, the command line), transformed to a number. */
export const chainIdSchema: z.ZodType<number, unknown> = z
  .string()
  .regex(CHAIN_ID_PATTERN, { message: CONFIG_MESSAGES.chainIdFormat })
  .transform(Number)
  .pipe(z.number().max(Number.MAX_SAFE_INTEGER, { message: CONFIG_MESSAGES.chainIdFormat }));

/**
 * The plain configuration file. Unknown keys fail, so a typo is caught instead of silently ignored, and an `apiKey`
 * fails with its own message: a secret does not belong in a plain file.
 */
export const configFileSchema: z.ZodType<ConfigFile, unknown> = z
  .strictObject({
    ...settingsShape,
    encryptionPrompt: z.boolean().optional(),
    apiKey: z.never({ message: CONFIG_MESSAGES.apiKeyInFile }).optional(),
  })
  .transform((config) => ({
    language: config.language,
    mode: config.mode,
    txServices: config.txServices,
    queueService: config.queueService,
    bitcoin: config.bitcoin,
    encryptionPrompt: config.encryptionPrompt,
  }));

/** The decrypted content of an encrypted file: the settings and, there only, the API key. */
export const protectedSettingsSchema: z.ZodType<ProtectedSettings, unknown> = z
  .strictObject({ ...settingsShape, apiKey: apiKey.optional() })
  .transform((settings) => ({
    language: settings.language,
    mode: settings.mode,
    txServices: settings.txServices,
    queueService: settings.queueService,
    bitcoin: settings.bitcoin,
    apiKey: settings.apiKey,
  }));

/** An encrypted configuration file: the envelope and nothing else. */
export const encryptedConfigFileSchema: z.ZodType<EncryptedConfigFile, unknown> = z.strictObject({
  encrypted: z.strictObject({
    version: z.literal(CONFIG_ENVELOPE_VERSION),
    card: z.string().regex(CARD_SERIAL_PATTERN),
    language: language.optional(),
    iv: base64Field('iv', CONFIG_IV_BYTES),
    tag: base64Field('tag', CONFIG_TAG_BYTES),
    data: base64Field('data'),
  }),
});

/** The environment variables the configuration reads; the others are ignored. */
export const configEnvironmentSchema: z.ZodType<ConfigEnvironment, unknown> = z
  .object({
    [API_KEY_VARIABLE]: optionalVariableSchema.pipe(apiKey.optional()),
  })
  .transform((environment) => ({ apiKey: environment[API_KEY_VARIABLE] }));
