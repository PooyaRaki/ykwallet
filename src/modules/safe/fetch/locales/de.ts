import type { Messages } from '#src/modules/safe/fetch/locales/messages.types.ts';

/** The German text of `ykwallet safe fetch`. */
export const DE: Messages = {
  usage: 'Aufruf: ykwallet safe fetch <safeTxHash> --chain-id <ID>',
  help:
    'Aufruf: ykwallet safe fetch <safeTxHash> --chain-id <ID>\n' +
    '\n' +
    'Ruft eine ausstehende Safe-Transaktion vom Safe Transaction Service der Chain ab und gibt sie als das\n' +
    'Transaktions-JSON aus, das ykwallet safe sign annimmt. Dem Dienst wird nicht vertraut: Die Transaktion wird\n' +
    'geprüft und abgelehnt, wenn ihre Felder nicht den angefragten safeTxHash ergeben.\n' +
    '\n' +
    'Nur im Online-Modus (siehe ykwallet mode). Bei der ersten Verwendung einer Chain werden Sie nach ihrem\n' +
    'Transaction Service gefragt; er wird in ~/.config/ykwallet/config.json gespeichert (siehe docs/services.md).\n' +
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
