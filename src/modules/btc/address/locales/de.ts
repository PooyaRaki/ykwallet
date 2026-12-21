import type { Messages } from '#src/modules/btc/address/locales/messages.types.ts';

/** The German text of `ykwallet btc address`. */
export const DE: Messages = {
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
