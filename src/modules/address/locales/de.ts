import type { Messages } from '#src/modules/address/locales/messages.types.ts';

/** The German text of `ykwallet address`. */
export const DE: Messages = {
  usage: 'Aufruf: ykwallet address',
  help:
    'Aufruf: ykwallet address\n' +
    '\n' +
    'Gibt die Signer-Adresse eines YubiKeys aus, sobald die Karte bewiesen hat, dass sie den Schlüssel besitzt: Nach\n' +
    'der Benutzer-PIN signiert sie eine zufällige Challenge (berühren Sie den YubiKey, wenn Sie dazu aufgefordert\n' +
    'werden), und die Signatur muss zur Adresse gehören. Sonst wird nichts signiert. Eine Karte, die gegen die\n' +
    'Kartenrichtlinie verstößt, wie ykwallet safe sign sie anwendet, wird abgelehnt (keine Ausnahme für alte Firmware).\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  noArguments: (usage: string): string => `ykwallet address nimmt keine Argumente an. ${usage}`,
  proofNotice:
    'Um zu beweisen, dass dieser YubiKey den Schlüssel besitzt, signiert er eine zufällige Challenge (sonst wird ' +
    'nichts signiert)',
  proven: 'Der YubiKey hat bewiesen, dass er den Schlüssel dieser Adresse besitzt',
  summary: 'Signer-Adresse eines YubiKeys ausgeben, mit der Benutzer-PIN bewiesen',
};
