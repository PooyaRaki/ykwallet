/** The English text of `ykwallet config`: the reference every other locale follows. */
export const EN = {
  /** One line on `ykwallet config`, for the overview. */
  summary: 'Store the API key in the encrypted configuration',
  /** One line on `ykwallet config api-key`. */
  apiKeySummary: 'Store the Safe API key in the encrypted configuration',
  /** Help of `ykwallet config api-key --help`. */
  apiKeyHelp:
    'Usage: ykwallet config api-key\n' +
    '\n' +
    'Asks for the Safe API key, without showing it, and stores it in the encrypted configuration of a\n' +
    'YubiKey, whose user PIN is asked first.\n' +
    'YKWALLET_API_KEY, when set, still wins over the stored key.\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** Usage line of a command; its path follows `ykwallet`. */
  usage: (path: string): string => `Usage: ykwallet ${path}`,
  /** A word typed after a command that takes none; the usage line follows. */
  noArguments: (usage: string): string => `Expected no arguments. ${usage}`,
  /** The hidden prompt for the API key. */
  apiKeyPrompt: 'Safe API key: ',
  /** Name of the API key, in errors about the input. */
  apiKeyLabel: 'API key',
  /** The API key was stored. */
  apiKeySaved: 'The API key is stored in the encrypted configuration.',
};
