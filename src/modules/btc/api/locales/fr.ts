/** The French text of the Esplora server. */
export const FR = {
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : ` : ${detail}`;
    return `${url} a répondu HTTP ${status}${reason}`;
  },
  notJson: (url: string): string => `${url} n’a pas répondu en JSON`,
  utxoContext: 'sorties non dépensées du serveur Esplora',
  feeContext: 'estimations de frais du serveur Esplora',
  missingTarget: 'doit inclure la cible de 3 blocs',
  duplicateOutput: 'ne doit pas contenir deux fois la même sortie',
  transactionTooLarge: (txid: string): string =>
    `La transaction ${txid} dépasse 1 Mio. ykwallet ne prend pas en charge la dépense d’une sortie d’une telle transaction`,
  txidMismatch: (ours: string, theirs: string): string =>
    `Le serveur Esplora a répondu à la transaction ${ours} avec un autre identifiant (${theirs}) : vérifiez-la dans un explorateur de blocs`,
};
