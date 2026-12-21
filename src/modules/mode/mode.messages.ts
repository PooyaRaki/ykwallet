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
    '            the signature over yourself. ykwallet safe fetch, ykwallet safe push and signing by safeTxHash\n' +
    '            are refused.\n' +
    '  online    ykwallet safe fetch, ykwallet safe push and ykwallet safe sign <safeTxHash> use the Safe\n' +
    '            services. A service that is not set yet is asked for the first time a command needs it.\n' +
    '            ykwallet setup is refused: it runs only offline.\n' +
    '\n' +
    'The mode is kept in ~/.config/ykwallet/config.json (see docs/services.md).\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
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

/** The German text of `ykwallet mode`. */
const DE: typeof EN = {
  usage: 'Aufruf: ykwallet mode [offline | online]',
  help:
    'Aufruf: ykwallet mode [offline | online]\n' +
    '\n' +
    'Zeigt oder ändert, ob ykwallet die Safe-Dienste kontaktieren darf. Ohne Argument wird der Modus angezeigt.\n' +
    '\n' +
    '  offline   Der Standard. Es wird nichts über das Netzwerk gesendet: Signieren Sie das selbst erstellte\n' +
    '            Transaktions-JSON, und übertragen Sie die Signatur selbst. ykwallet safe fetch, ykwallet safe\n' +
    '            push und das Signieren per safeTxHash werden abgelehnt.\n' +
    '  online    ykwallet safe fetch, ykwallet safe push und ykwallet safe sign <safeTxHash> nutzen die\n' +
    '            Safe-Dienste. Nach einem noch nicht eingestellten Dienst werden Sie gefragt, sobald ein Befehl\n' +
    '            ihn zum ersten Mal braucht. ykwallet setup wird abgelehnt: Es läuft nur offline.\n' +
    '\n' +
    'Der Modus steht in ~/.config/ykwallet/config.json (siehe docs/services.md).\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  oneMode: (usage: string): string => `Höchstens ein Modus erwartet. ${usage}`,
  offline: 'ykwallet ist offline: Es kontaktiert die Safe-Dienste nie. Wechseln mit: ykwallet mode online',
  online: 'ykwallet ist online: Es darf die Safe-Dienste kontaktieren. Wechseln mit: ykwallet mode offline',
  saved: (path: string): string => `Gespeichert in ${path}`,
  summary: 'Offline- oder Online-Modus anzeigen oder wechseln',
};

/** The text of `ykwallet mode`, in the locale of the environment. */
export const MODE_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
