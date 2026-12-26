/** The German text of `ykwallet address`. */
export const DE = {
  usage: 'Aufruf: ykwallet address',
  help:
    'Aufruf: ykwallet address\n' +
    '\n' +
    'Gibt die Ethereum-Adresse eines YubiKeys (die Signer-Adresse) und dann seine Bitcoin-Adresse aus (natives SegWit,\n' +
    'in dem unter bitcoin.network eingestellten Netzwerk), eine pro Zeile, sobald die Karte bewiesen hat, dass sie beide\n' +
    'Schlüssel besitzt: Nach der Benutzer-PIN signiert jeder Schlüssel eine zufällige Challenge (berühren Sie den\n' +
    'YubiKey, wenn Sie dazu aufgefordert werden, einmal pro Schlüssel). Sonst wird nichts signiert und kein Server\n' +
    'kontaktiert, daher funktioniert es offline.\n' +
    '\n' +
    'Ein YubiKey ohne verwendbaren Bitcoin-Schlüssel gibt nur seine Ethereum-Adresse aus, und eine Warnung nennt den\n' +
    'Grund. Eine Karte, die gegen die Kartenrichtlinie verstößt, wie ykwallet safe sign sie anwendet, wird abgelehnt\n' +
    '(keine Ausnahme für alte Firmware).\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  noArguments: (usage: string): string => `ykwallet address nimmt keine Argumente an. ${usage}`,
  networkNotice: (network: string): string => `Bitcoin-Netzwerk: ${network}`,
  ethereumProofNotice:
    'Um zu beweisen, dass dieser YubiKey den Ethereum-Schlüssel besitzt, signiert er eine zufällige Challenge (sonst ' +
    'wird nichts signiert)',
  ethereumProven: 'Der YubiKey hat bewiesen, dass er den Schlüssel seiner Ethereum-Adresse besitzt',
  bitcoinProofNotice:
    'Um zu beweisen, dass dieser YubiKey den Bitcoin-Schlüssel besitzt, signiert er eine zufällige Challenge (sonst ' +
    'wird nichts signiert)',
  bitcoinProven: 'Der YubiKey hat bewiesen, dass er den Schlüssel seiner Bitcoin-Adresse besitzt',
  noBitcoinAddress: (reason: string): string => `Keine Bitcoin-Adresse: ${reason}`,
  summary: 'Ethereum- und Bitcoin-Adresse eines YubiKeys ausgeben, mit der Benutzer-PIN bewiesen',
};
