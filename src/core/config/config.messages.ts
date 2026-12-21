import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the configuration: the reference every other locale follows. */
const EN = {
  /** The configuration file is not JSON; its path follows. */
  configNotJson: (path: string): string => `${path} is not valid JSON`,
  /** Name of the configuration, in errors about its content. */
  configContext: 'configuration',
  /** A service URL that is not https, or http to another machine. */
  serviceUrl: 'must be an https URL (plain http only for localhost)',
  /** The configuration file holds an API key. */
  apiKeyInFile: 'the API key must not be stored in the file: remove it and set YKWALLET_API_KEY instead',
  /** An API key with a space, a control character or a non-ASCII character. */
  apiKeyFormat: 'must be visible ASCII characters without spaces',
  /** Name of the environment variables, in errors about them. */
  environmentContext: 'environment',
  /** A mode that is neither `offline` nor `online`. */
  modeFormat: 'must be offline or online',
  /** A Bitcoin network that is neither `mainnet` nor `signet`. */
  bitcoinNetworkFormat: 'must be mainnet or signet',
  /** A chain id that is not a positive decimal number. */
  chainIdFormat: 'must be a chain id: a positive decimal number',
};

/** The German text of the configuration. */
const DE: typeof EN = {
  configNotJson: (path: string): string => `${path} ist kein gültiges JSON`,
  configContext: 'Konfiguration',
  serviceUrl: 'muss eine https-URL sein (http nur für localhost)',
  apiKeyInFile:
    'der API-Schlüssel darf nicht in der Datei stehen: Entfernen Sie ihn und setzen Sie stattdessen YKWALLET_API_KEY',
  apiKeyFormat: 'muss aus sichtbaren ASCII-Zeichen ohne Leerzeichen bestehen',
  environmentContext: 'Umgebung',
  modeFormat: 'muss offline oder online sein',
  bitcoinNetworkFormat: 'muss mainnet oder signet sein',
  chainIdFormat: 'muss eine Chain-ID sein: eine positive Dezimalzahl',
};

/** The text of the configuration, in the locale of the environment. */
export const CONFIG_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
