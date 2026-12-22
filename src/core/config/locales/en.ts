/** The English text of the configuration: the reference every other locale follows. */
export const EN = {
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
  /** The card holds no configuration key, or not one of the right size. */
  noConfigKeyOnCard:
    'the YubiKey holds no key for this configuration (it may have been reset). The configuration cannot be read: ' +
    'delete ykwallet/config.json in your configuration folder (~/.config by default) and set the services again',
  /** The encrypted file does not decrypt with the card's key. */
  configTampered: 'the configuration file was changed outside ykwallet or encrypted with another key',
  /** The encrypted file is not the one whose digest the card holds. */
  configNotLatest:
    'the configuration file is not the one ykwallet last wrote: it was edited, or an older copy was put back. If ' +
    'another ykwallet command was saving at the same time, run this one again',
  /** A save stopped half-way and its temporary file does not match the card; its path follows. */
  configTempLeftover: (path: string): string =>
    `the configuration file does not match the YubiKey, and neither does the unfinished save in ${path}`,
  /** A plain configuration file, which is never read; its path follows. */
  configPlain: (path: string): string =>
    `${path} is not encrypted, and ykwallet reads only an encrypted configuration. If you wrote it yourself, run: ` +
    'ykwallet config encrypt. If ykwallet encrypted it before, someone replaced the file: check every setting first',
  /** The person did not confirm the settings `config encrypt` showed. */
  configNotConfirmed: 'Encryption cancelled: the settings were not confirmed',
  /** The configuration file sets the language, which has its own file. */
  languageInFile: 'the language is set in language.json, in the same folder: move it there',
  /** `config encrypt` on a file that is already encrypted. */
  configAlreadyEncrypted: 'the configuration is already encrypted',
  /** `config decrypt` without an encrypted file. */
  configNotEncrypted: 'there is no encrypted configuration',
  /** The person kept the key already on the card. */
  configEncryptAborted: 'Encryption cancelled: the key already on the YubiKey was kept',
  /** Name of the typed API key, in errors about it. */
  apiKeyContext: 'API key',
  /** A base64 field of the encrypted file has the wrong size; the field's name follows. */
  envelopeField: (field: string): string => `${field} is not valid base64 of the expected size`,
  /** The card chosen to sign is not the one that holds the encrypted configuration's key; that card's serial follows. */
  signerNotConfigCard: (serial: string): string =>
    `This YubiKey does not hold the configuration key: sign with YubiKey ${serial}, or run ykwallet config decrypt first`,
};
