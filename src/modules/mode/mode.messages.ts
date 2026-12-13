import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet mode`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet mode [offline | online]',
  /** Help of `ykwallet mode --help`: the usage line, what the command does and its arguments. */
  help:
    'Usage: ykwallet mode [offline | online]\n' +
    '\n' +
    'Shows or switches whether ykwallet may contact the Safe services. Without an argument, it shows the mode.\n' +
    '\n' +
    '  offline   The default. Nothing is sent over the network: sign the transaction JSON you built, and carry\n' +
    '            the signature over yourself. ykwallet fetch, ykwallet push and signing by safeTxHash are refused.\n' +
    '  online    ykwallet fetch, ykwallet push and ykwallet sign <safeTxHash> use the Safe services. A service that is\n' +
    '            not set yet is asked for the first time a command needs it.\n' +
    '\n' +
    'The mode is kept in ~/.config/ykwallet/config.json (see docs/services.md).\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** An argument error from `parseArgs`, then the usage line. */
  badOption: (reason: string, usage: string): string => `${reason}. ${usage}`,
  /** More than one argument; the usage line follows. */
  oneMode: (usage: string): string => `Expected at most one mode. ${usage}`,
  /** The mode is offline. */
  offline: 'ykwallet is offline: it never contacts the Safe services. Switch with: ykwallet mode online',
  /** The mode is online. */
  online: 'ykwallet is online: it may contact the Safe services. Switch with: ykwallet mode offline',
  /** The mode was written; the configuration file follows. */
  saved: (path: string): string => `Saved to ${path}`,
  /** One line on `ykwallet mode`, for the overview. */
  summary: 'Show or switch between offline and online mode',
};

/** The text of `ykwallet mode`, in the locale of the environment. */
export const MODE_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
