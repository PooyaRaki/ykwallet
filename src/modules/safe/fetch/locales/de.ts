/** The German text of `ykwallet safe fetch`. */
export const DE = {
  usage: 'Aufruf: ykwallet safe fetch <safeTxHash> [--chain-id <ID>]',
  help:
    'Aufruf: ykwallet safe fetch <safeTxHash> [--chain-id <ID>]\n' +
    '\n' +
    'Ruft eine ausstehende Safe-Transaktion vom Safe Queue Service ab, der ihre Chain kennt, und gibt sie als das\n' +
    'Transaktions-JSON aus, das ykwallet safe sign annimmt. Dem Dienst wird nicht vertraut: Die Transaktion wird\n' +
    'geprüft und abgelehnt, wenn ihre Felder nicht den angefragten safeTxHash ergeben. Kein anderer\n' +
    'Dienst wird nach der Transaktion gefragt.\n' +
    '\n' +
    'Zuerst werden ein YubiKey und seine Benutzer-PIN abgefragt: Die Dienste stehen in seiner Konfiguration. Nach\n' +
    'einem noch nicht eingestellten Dienst werden Sie gefragt, und er wird dort gespeichert: der Queue Service und der\n' +
    'Transaction Service der Chain, der die Version des Safe liefert (siehe docs/services.md).\n' +
    '\n' +
    'Optionen:\n' +
    '  --chain-id <ID>   Eine Transaktion auf einer anderen Chain ablehnen\n' +
    '  -h, --help        Diese Hilfe anzeigen',
  oneHash: (usage: string): string => `Genau ein safeTxHash-Argument erwartet. ${usage}`,
  options: {
    'chain-id': 'Eine Transaktion auf einer anderen Chain ablehnen',
  },
  summary: 'Ausstehende Safe-Transaktion als JSON für ykwallet safe sign abrufen',
};
