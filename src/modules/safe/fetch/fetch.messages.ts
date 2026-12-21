import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet safe fetch`: the reference every other locale follows. */
const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet safe fetch <safeTxHash> --chain-id <id>',
  /** Help of `ykwallet safe fetch --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet safe fetch <safeTxHash> --chain-id <id>\n' +
    '\n' +
    'Fetches a pending Safe transaction from the Safe Transaction Service of the chain, and prints it as the\n' +
    'transaction JSON ykwallet safe sign takes. The service is not trusted: the transaction is validated, and refused\n' +
    'unless its fields hash to the safeTxHash you asked for.\n' +
    '\n' +
    'Online mode only (see ykwallet mode). The first time a chain is used, its Transaction Service is asked for and\n' +
    'saved in ~/.config/ykwallet/config.json (see docs/services.md).\n' +
    '\n' +
    'Options:\n' +
    '  --chain-id <id>   The chain of the Safe, e.g. 1 for Ethereum\n' +
    '  -h, --help        Show this help',
  /** No safeTxHash, or more than one; the usage line follows. */
  oneHash: (usage: string): string => `Expected exactly one safeTxHash argument. ${usage}`,
  /** `--chain-id` is missing; the usage line follows. */
  noChainId: (usage: string): string => `--chain-id is required. ${usage}`,
  /** One line on each option, for Tab completion. */
  options: {
    'chain-id': 'The chain of the Safe, e.g. 1 for Ethereum',
  },
  /** One line on `ykwallet safe fetch`, for the overview. */
  summary: 'Fetch a pending Safe transaction as JSON for ykwallet safe sign',
};

/** The German text of `ykwallet safe fetch`. */
const DE: typeof EN = {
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

/** The text of `ykwallet safe fetch`, in the locale of the environment. */
export const FETCH_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
