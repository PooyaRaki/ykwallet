/** The English text of `ykwallet config`: the reference every other locale follows. */
export const EN = {
  /** One line on `ykwallet config`, for the overview. */
  summary: 'Encrypt or decrypt the configuration, or store the API key in it',
  /** One line on `ykwallet config encrypt`. */
  encryptSummary: 'Encrypt the configuration with a new key stored on your YubiKey',
  /** Help of `ykwallet config encrypt --help`. */
  encryptHelp:
    'Usage: ykwallet config encrypt\n' +
    '\n' +
    'Encrypts ~/.config/ykwallet/config.json with a new random key, stored on the YubiKey you pick together with a\n' +
    'hash of the file. ykwallet reads only an encrypted configuration: this command is how one you wrote by hand gets\n' +
    'in. It shows the settings and asks before it encrypts them. The file is then unreadable without that card and its\n' +
    'user PIN, and any change to it, or an older copy put back, is refused. Every save writes a new key.\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** One line on `ykwallet config decrypt`. */
  decryptSummary: 'Write the configuration back as plain JSON and clear its key on the YubiKey',
  /** Help of `ykwallet config decrypt --help`. */
  decryptHelp:
    'Usage: ykwallet config decrypt\n' +
    '\n' +
    'Checks and decrypts ~/.config/ykwallet/config.json with the key on its YubiKey, writes it back as plain JSON\n' +
    'and clears the key on the card. Use it to edit the settings by hand or to move them to another YubiKey: ykwallet\n' +
    'refuses the plain file until you run ykwallet config encrypt. A stored API key is not written to the plain file: set YKWALLET_API_KEY again.\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** One line on `ykwallet config api-key`. */
  apiKeySummary: 'Store the Safe API key in the encrypted configuration',
  /** Help of `ykwallet config api-key --help`. */
  apiKeyHelp:
    'Usage: ykwallet config api-key\n' +
    '\n' +
    'Asks for the Safe API key, without showing it, and stores it in the encrypted configuration.\n' +
    'YKWALLET_API_KEY, when set, still wins over the stored key.\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** Usage line of a command; its path follows `ykwallet`. */
  usage: (path: string): string => `Usage: ykwallet ${path}`,
  /** A word typed after a command that takes none; the usage line follows. */
  noArguments: (usage: string): string => `Expected no arguments. ${usage}`,
  /** The configuration is now encrypted; the card's serial follows. */
  encrypted: (serial: string): string => `The configuration is encrypted with the key on YubiKey ${serial}.`,
  /** The configuration is plain again. */
  decrypted: 'The configuration is plain JSON again. ykwallet refuses it until you run: ykwallet config encrypt',
  /** An API key was stored and is not written to the plain file. */
  droppedApiKey: 'The stored API key was not written to the plain file: set it in YKWALLET_API_KEY again.',
  /** The hidden prompt for the API key. */
  apiKeyPrompt: 'Safe API key: ',
  /** Name of the API key, in errors about the input. */
  apiKeyLabel: 'API key',
  /** The API key was stored. */
  apiKeySaved: 'The API key is stored in the encrypted configuration.',
};
