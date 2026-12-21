import type { Messages } from '#src/modules/mode/locales/messages.types.ts';

/** The German text of `ykwallet mode`. */
export const DE: Messages = {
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
