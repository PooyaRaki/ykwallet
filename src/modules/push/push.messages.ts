import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `yksafe push`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: 'Usage: yksafe push <safeTxHash> <signature>',
  /** Help of `yksafe push --help`: the usage line, what the command does and its options. */
  help:
    'Usage: yksafe push <safeTxHash> <signature>\n' +
    '\n' +
    'Adds a signature from yksafe sign to a pending transaction on the Safe Queue Service, so it shows in\n' +
    'Safe{Wallet} as a confirmation. The service checks that the signature is from an owner of the Safe;\n' +
    "that owner's address is printed on stdout.\n" +
    '\n' +
    'Online mode only (see yksafe mode). The first time, the Queue Service is asked for and saved in\n' +
    '~/.config/yksafe/config.json (see docs/services.md).\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** An argument error from `parseArgs`, then the usage line. */
  badOption: (reason: string, usage: string): string => `${reason}. ${usage}`,
  /** Not exactly a hash and a signature; the usage line follows. */
  twoArguments: (usage: string): string => `Expected a safeTxHash and a signature. ${usage}`,
  /** The signature was added; the owner it is from follows. */
  added: (owner: string): string => `Signature of owner ${owner} added`,
  /** One line on `yksafe push`, for the overview. */
  summary: 'Add a signature to a pending Safe transaction',
};

/** The text of `yksafe push`, in the locale of the environment. */
export const PUSH_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
