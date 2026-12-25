/** The Spanish text of Bitcoin transactions. */
export const ES = {
  networkNotice: (network: string): string => `Red de Bitcoin: ${network}`,
  serverNotice: (host: string): string => `Servidor de Bitcoin: ${host}`,
  amountFormat: 'El importe debe estar en BTC, con punto decimal y 8 decimales como máximo, por ejemplo 0.015',
  amountNotPositive: 'El importe debe ser mayor que 0',
  amountTooLarge: 'El importe no debe superar los 21000000 BTC',
  belowDust: (minimum: string): string =>
    `El importe debe ser como mínimo de ${minimum} BTC; de lo contrario, los nodos no lo retransmitirán`,
  feeRateTooLow: 'La tasa de comisión debe ser un número en sat/vB, como mínimo 1',
  wrongNetwork: (network: string): string => `Esa dirección no es una dirección de ${network}. Compruebe la dirección`,
  invalidAddress: 'Esa no es una dirección de Bitcoin válida: compruebe si tiene algún error de escritura',
  insufficientFunds: (available: string, needed: string): string =>
    `No hay suficientes bitcoins confirmados: se pueden gastar ${available} BTC, y este pago necesita ${needed} BTC con su comisión`,
  noFundsAfterFee:
    'Tras descontar la comisión, no queda de los bitcoins confirmados ningún importe que merezca la pena enviar',
  signatureMismatch: 'Una firma de la YubiKey no corresponde a la transacción: no se ha enviado nada',
  outputMismatch: (outpoint: string): string =>
    `La salida ${outpoint} que indica el servidor Esplora no coincide con la transacción que la creó: no se ha firmado nada`,
  feeMismatch: 'La transacción firmada no coincide con la comisión prevista: no se ha enviado nada',
  feeShareWarning: (fee: string, amount: string): string =>
    `La comisión de ${fee} BTC supera el 10 % de los ${amount} BTC enviados`,
  feeRateWarning: (rate: string, fastest: string): string =>
    `La tasa de comisión de ${rate} sat/vB es más del doble de la estimación más rápida (${fastest} sat/vB)`,
};
