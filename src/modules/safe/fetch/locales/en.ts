/** The English text of `ykwallet safe fetch`: the reference every other locale follows. */
export const EN = {
  /** Usage line. */
  usage: 'Usage: ykwallet safe fetch <safeTxHash> [--chain-id <id>]',
  /** Help of `ykwallet safe fetch --help`: the usage line, what the command does and its options. */
  help:
    'Usage: ykwallet safe fetch <safeTxHash> [--chain-id <id>]\n' +
    '\n' +
    'Fetches a pending Safe transaction from the Safe Queue Service, which finds its chain, and prints it as the\n' +
    'transaction JSON ykwallet safe sign takes. The service is not trusted: the transaction is validated, and refused\n' +
    'unless its fields hash to the safeTxHash you asked for. No other service is asked for the transaction.\n' +
    '\n' +
    'It asks for a YubiKey and its user PIN first: the services are in its configuration. A service not set yet\n' +
    'is asked for and saved there: the Queue Service, and the Transaction Service of the chain, which gives the\n' +
    'version of the Safe (see docs/services.md).\n' +
    '\n' +
    'Options:\n' +
    '  --chain-id <id>   Refuse a transaction on another chain\n' +
    '  -h, --help        Show this help',
  /** No safeTxHash, or more than one; the usage line follows. */
  oneHash: (usage: string): string => `Expected exactly one safeTxHash argument. ${usage}`,
  /** One line on each option, for Tab completion. */
  options: {
    'chain-id': 'Refuse a transaction on another chain',
  },
  /** One line on `ykwallet safe fetch`, for the overview. */
  summary: 'Fetch a pending Safe transaction as JSON for ykwallet safe sign',
};
