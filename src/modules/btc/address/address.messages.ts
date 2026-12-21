import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet btc address`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet btc address',
  /** Help of `ykwallet btc address --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet btc address\n' +
    '\n' +
    'Prints the Bitcoin address of a YubiKey (native SegWit, on the network set in bitcoin.network) once the card has\n' +
    'proven it holds the key: after the user PIN, it signs a random challenge (touch the key when asked). Nothing else\n' +
    'is signed and no server is contacted, so it works offline.\n' +
    '\n' +
    'Options:\n' +
    '  -h, --help   Show this help',
  /** Arguments were given; the usage line follows. */
  noArguments: (usage: string): string => `ykwallet btc address takes no arguments. ${usage}`,
  /** Shown before the PIN prompt: why the PIN is needed. */
  proofNotice: 'To prove this YubiKey holds the Bitcoin key, it signs a random challenge (nothing else is signed)',
  /** Shown once the challenge signature verifies. */
  proven: 'The YubiKey proved it holds the key of this Bitcoin address',
  /** One line on `ykwallet btc address`, for the overview. */
  summary: 'Print the Bitcoin address of a YubiKey, proven with the user PIN',
};

/** The German text of `ykwallet btc address`. */
const DE: typeof EN = {
  usage: 'Aufruf: ykwallet btc address',
  help:
    'Aufruf: ykwallet btc address\n' +
    '\n' +
    'Gibt die Bitcoin-Adresse eines YubiKeys aus (natives SegWit, in dem unter bitcoin.network eingestellten Netzwerk),\n' +
    'sobald die Karte bewiesen hat, dass sie den Schlüssel besitzt: Nach der Benutzer-PIN signiert sie eine zufällige\n' +
    'Challenge (berühren Sie den YubiKey, wenn Sie dazu aufgefordert werden). Sonst wird nichts signiert und kein\n' +
    'Server kontaktiert, daher funktioniert es offline.\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  noArguments: (usage: string): string => `ykwallet btc address nimmt keine Argumente an. ${usage}`,
  proofNotice:
    'Um zu beweisen, dass dieser YubiKey den Bitcoin-Schlüssel besitzt, signiert er eine zufällige Challenge (sonst ' +
    'wird nichts signiert)',
  proven: 'Der YubiKey hat bewiesen, dass er den Schlüssel dieser Bitcoin-Adresse besitzt',
  summary: 'Bitcoin-Adresse eines YubiKeys ausgeben, mit der Benutzer-PIN bewiesen',
};

/** The text of `ykwallet btc address`, in the locale of the environment. */
export const BTC_ADDRESS_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
