import type { Messages } from '#src/modules/safe/push/locales/messages.types.ts';

/** The German text of `ykwallet safe push`. */
export const DE: Messages = {
  usage: 'Aufruf: ykwallet safe push <safeTxHash> <Signatur>',
  help:
    'Aufruf: ykwallet safe push <safeTxHash> <Signatur>\n' +
    '\n' +
    'Fügt eine Signatur von ykwallet safe sign zu einer ausstehenden Transaktion im Safe Queue Service hinzu, sodass\n' +
    'sie in Safe{Wallet} als Bestätigung erscheint. Der Dienst prüft, dass die Signatur von einem Eigentümer des Safe\n' +
    'stammt; dessen Adresse wird auf stdout ausgegeben.\n' +
    '\n' +
    'Nur im Online-Modus (siehe ykwallet mode). Beim ersten Mal werden Sie nach dem Queue Service gefragt; er wird\n' +
    'in ~/.config/ykwallet/config.json gespeichert (siehe docs/services.md).\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  twoArguments: (usage: string): string => `Ein safeTxHash und eine Signatur erwartet. ${usage}`,
  added: (owner: string): string => `Signatur des Eigentümers ${owner} hinzugefügt`,
  summary: 'Signatur zu einer ausstehenden Safe-Transaktion hinzufügen',
};
