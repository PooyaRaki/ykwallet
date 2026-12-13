import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet push`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet push <safeTxHash> <signature>',
  /** Help of `ykwallet push --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet push <safeTxHash> <signature>\n' +
    '\n' +
    'Adds a signature from ykwallet sign to a pending transaction on the Safe Queue Service, so it shows in\n' +
    'Safe{Wallet} as a confirmation. The service checks that the signature is from an owner of the Safe;\n' +
    "that owner's address is printed on stdout.\n" +
    '\n' +
    'Online mode only (see ykwallet mode). The first time, the Queue Service is asked for and saved in\n' +
    '~/.config/ykwallet/config.json (see docs/services.md).\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** An argument error from `parseArgs`, then the usage line. */
  badOption: (reason: string, usage: string): string => `${reason}. ${usage}`,
  /** Not exactly a hash and a signature; the usage line follows. */
  twoArguments: (usage: string): string => `Expected a safeTxHash and a signature. ${usage}`,
  /** The signature was added; the owner it is from follows. */
  added: (owner: string): string => `Signature of owner ${owner} added`,
  /** One line on `ykwallet push`, for the overview. */
  summary: 'Add a signature to a pending Safe transaction',
};

/** The text of `ykwallet push`, in the locale of the environment. */
export const PUSH_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
