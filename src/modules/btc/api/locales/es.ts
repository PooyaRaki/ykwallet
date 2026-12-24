/** The Spanish text of the Esplora server. */
export const ES = {
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : `: ${detail}`;
    return `${url} ha respondido HTTP ${status}${reason}`;
  },
  notJson: (url: string): string => `${url} no ha respondido con JSON`,
  utxoContext: 'salidas no gastadas del servidor Esplora',
  feeContext: 'estimaciones de comisión del servidor Esplora',
  missingTarget: 'debe incluir el objetivo de 3 bloques',
  duplicateOutput: 'no debe incluir la misma salida dos veces',
  txidMismatch: (ours: string, theirs: string): string =>
    `El servidor Esplora ha respondido a la transacción ${ours} con otro identificador (${theirs}): compruébela en un explorador de bloques`,
};
