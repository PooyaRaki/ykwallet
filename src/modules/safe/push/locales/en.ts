/** The English text of `ykwallet safe push`: the reference every other locale follows. */
export const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet safe push <safeTxHash> <signature>',
  /** Help of `ykwallet safe push --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet safe push <safeTxHash> <signature>\n' +
    '\n' +
    'Adds a signature from ykwallet safe sign to a pending transaction on the Safe Queue Service, so it shows in\n' +
    'Safe{Wallet} as a confirmation. The service checks that the signature is from an owner of the Safe;\n' +
    "that owner's address is printed on stdout.\n" +
    '\n' +
    'It asks for a YubiKey and its user PIN first: the service is in its configuration. The first time, the Queue\n' +
    'Service is asked for and saved there (see docs/services.md).\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** Not exactly a hash and a signature; the usage line follows. */
  twoArguments: (usage: string): string => `Expected a safeTxHash and a signature. ${usage}`,
  /** The signature was added; the owner it is from follows. */
  added: (owner: string): string => `Signature of owner ${owner} added`,
  /** One line on `ykwallet safe push`, for the overview. */
  summary: 'Add a signature to a pending Safe transaction',
};
