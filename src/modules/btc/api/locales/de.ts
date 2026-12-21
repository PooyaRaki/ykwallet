import type { Messages } from '#src/modules/btc/api/locales/messages.types.ts';

/** The German text of the Esplora server. */
export const DE: Messages = {
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : `: ${detail}`;
    return `${url} hat mit HTTP ${status} geantwortet${reason}`;
  },
  notJson: (url: string): string => `${url} hat nicht mit JSON geantwortet`,
  utxoContext: 'nicht ausgegebene Outputs vom Esplora-Server',
  feeContext: 'Gebührenschätzungen vom Esplora-Server',
  missingTarget: 'muss das 3-Block-Ziel enthalten',
  txidMismatch: (ours: string, theirs: string): string =>
    `Der Esplora-Server hat auf die Transaktion ${ours} mit einer anderen ID geantwortet (${theirs}): Prüfen Sie sie in einem Block-Explorer`,
};
