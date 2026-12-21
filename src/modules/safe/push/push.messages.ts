import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet safe push`: the reference every other locale follows. */
const EN = {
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
    'Online mode only (see ykwallet mode). The first time, the Queue Service is asked for and saved in\n' +
    '~/.config/ykwallet/config.json (see docs/services.md).\n' +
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

/** The German text of `ykwallet safe push`. */
const DE: typeof EN = {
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

/** The text of `ykwallet safe push`, in the locale of the environment. */
export const PUSH_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
