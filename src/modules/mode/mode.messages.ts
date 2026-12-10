import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `yksafe mode`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: 'Usage: yksafe mode [offline | online]',
  /** Help of `yksafe mode --help`: the usage line, what the command does and its arguments. */
  help:
    'Usage: yksafe mode [offline | online]\n' +
    '\n' +
    'Shows or switches whether yksafe may contact the Safe services. Without an argument, it shows the mode.\n' +
    '\n' +
    '  offline   The default. Nothing is sent over the network: sign the transaction JSON you built, and carry\n' +
    '            the signature over yourself. yksafe fetch, yksafe push and signing by safeTxHash are refused.\n' +
    '  online    yksafe fetch, yksafe push and yksafe sign <safeTxHash> use the Safe services. A service that is\n' +
    '            not set yet is asked for the first time a command needs it.\n' +
    '\n' +
    'The mode is kept in ~/.config/yksafe/config.json (see docs/services.md).\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** An argument error from `parseArgs`, then the usage line. */
  badOption: (reason: string, usage: string): string => `${reason}. ${usage}`,
  /** More than one argument; the usage line follows. */
  oneMode: (usage: string): string => `Expected at most one mode. ${usage}`,
  /** The mode is offline. */
  offline: 'yksafe is offline: it never contacts the Safe services. Switch with: yksafe mode online',
  /** The mode is online. */
  online: 'yksafe is online: it may contact the Safe services. Switch with: yksafe mode offline',
  /** The mode was written; the configuration file follows. */
  saved: (path: string): string => `Saved to ${path}`,
  /** One line on `yksafe mode`, for the overview. */
  summary: 'Show or switch between offline and online mode',
};

/** The text of `yksafe mode`, in the locale of the environment. */
export const MODE_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
