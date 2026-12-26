/** The German text of `ykwallet safe fetch`. */
export const DE = {
  usage: 'Aufruf: ykwallet safe fetch <safeTxHash> --chain-id <ID>',
  help:
    'Aufruf: ykwallet safe fetch <safeTxHash> --chain-id <ID>\n' +
    '\n' +
    'Ruft eine ausstehende Safe-Transaktion vom Safe Transaction Service der Chain ab und gibt sie als das\n' +
    'Transaktions-JSON aus, das ykwallet safe sign annimmt. Dem Dienst wird nicht vertraut: Die Transaktion wird\n' +
    'geprüft und abgelehnt, wenn ihre Felder nicht den angefragten safeTxHash ergeben.\n' +
    '\n' +
    'Zuerst werden ein YubiKey und seine Benutzer-PIN abgefragt: Die Dienste stehen in seiner Konfiguration. Bei der\n' +
    'ersten Verwendung einer Chain werden Sie nach ihrem Transaction Service gefragt; er wird dort gespeichert (siehe\n' +
    'docs/services.md).\n' +
    '\n' +
    'Optionen:\n' +
    '  --chain-id <ID>   Die Chain des Safe, z. B. 1 für Ethereum\n' +
    '  -h, --help        Diese Hilfe anzeigen',
  oneHash: (usage: string): string => `Genau ein safeTxHash-Argument erwartet. ${usage}`,
  noChainId: (usage: string): string => `--chain-id ist erforderlich. ${usage}`,
  options: {
    'chain-id': 'Die Chain des Safe, z. B. 1 für Ethereum',
  },
  summary: 'Ausstehende Safe-Transaktion als JSON für ykwallet safe sign abrufen',
};
