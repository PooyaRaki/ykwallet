/** The English text of the configuration: the reference every other locale follows. */
export const EN = {
  /** The configuration file is not JSON; its path follows. */
  configNotJson: (path: string): string => `${path} is not valid JSON`,
  /** Name of the configuration, in errors about its content. */
  configContext: 'configuration',
  /** A service URL that is not https, or http to another machine. */
  serviceUrl: 'must be an https URL (plain http only for localhost)',
  /** An API key with a space, a control character or a non-ASCII character. */
  apiKeyFormat: 'must be visible ASCII characters without spaces',
  /** Name of the environment variables, in errors about them. */
  environmentContext: 'environment',
  /** A Bitcoin network that is neither `mainnet` nor `signet`. */
  bitcoinNetworkFormat: 'must be mainnet or signet',
  /** A chain id that is not a positive decimal number. */
  chainIdFormat: 'must be a chain id: a positive decimal number',
  /** The card holds no configuration key, or not one of the right size; the file follows. */
  noConfigKeyOnCard: (path: string): string =>
    'the YubiKey holds no key for this configuration (it may have been reset). The configuration cannot be ' +
    `read: delete ${path} and set the services again, or, after a reset, run ykwallet config api-key to start over`,
  /** The encrypted file does not decrypt with the card's key. */
  configTampered: 'the configuration file was changed outside ykwallet or encrypted with another key',
  /** The encrypted file is not the one whose digest the card holds; its path follows. */
  configNotLatest: (path: string): string =>
    `${path} is not the configuration this YubiKey last saved: it was edited, an older copy was put back, or ` +
    'the YubiKey has saved another one on another computer. Put the latest copy there, or delete the file and' +
    ' set the services again',
  /** A save stopped half-way and its temporary file does not match the card; its path follows. */
  configTempLeftover: (path: string): string =>
    `the configuration file does not match the YubiKey, and neither does the unfinished save in ${path}`,
  /** A plain configuration file, which is never read; its path follows. */
  configPlain: (path: string): string =>
    `${path} is not encrypted, and ykwallet reads only a configuration it wrote itself. If you did not put this file ` +
    'there, someone replaced yours. Delete it and set the services again',
  /** The person kept the key already on the card. */
  configEncryptAborted: 'Encryption cancelled: the key already on the YubiKey was kept',
  /** Name of the typed API key, in errors about it. */
  apiKeyContext: 'API key',
  /** A base64 field of the encrypted file has the wrong size; the field's name follows. */
  envelopeField: (field: string): string => `${field} is not valid base64 of the expected size`,
};
