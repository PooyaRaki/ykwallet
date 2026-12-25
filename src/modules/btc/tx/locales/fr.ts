/** The French text of Bitcoin transactions. */
export const FR = {
  networkNotice: (network: string): string => `Réseau Bitcoin : ${network}`,
  serverNotice: (host: string): string => `Serveur Bitcoin : ${host}`,
  amountFormat: 'Le montant doit être en BTC, avec un point décimal et au plus 8 décimales, par exemple 0.015',
  amountNotPositive: 'Le montant doit être supérieur à 0',
  amountTooLarge: 'Le montant ne doit pas dépasser 21000000 BTC',
  belowDust: (minimum: string): string =>
    `Le montant doit être d’au moins ${minimum} BTC, sinon les nœuds ne le relaieront pas`,
  feeRateTooLow: 'Le taux de frais doit être un nombre en sat/vB, au moins 1',
  wrongNetwork: (network: string): string => `Cette adresse n’est pas une adresse ${network}. Vérifiez l’adresse`,
  invalidAddress: 'Ce n’est pas une adresse Bitcoin valide : vérifiez qu’elle ne contient pas de faute de frappe',
  insufficientFunds: (available: string, needed: string): string =>
    `Pas assez de bitcoins confirmés : ${available} BTC peuvent être dépensés, et ce paiement nécessite ${needed} BTC, frais compris`,
  noFundsAfterFee:
    'Une fois les frais déduits, il ne reste des bitcoins confirmés aucun montant qui vaille d’être envoyé',
  signatureMismatch: 'Une signature de la YubiKey ne correspond pas à la transaction : rien n’a été envoyé',
  outputMismatch: (outpoint: string): string =>
    `La sortie ${outpoint} indiquée par le serveur Esplora ne correspond pas à la transaction qui l’a créée : rien n’a été signé`,
  feeMismatch: 'La transaction signée ne correspond pas aux frais prévus : rien n’a été envoyé',
  feeShareWarning: (fee: string, amount: string): string =>
    `Les frais de ${fee} BTC dépassent 10 % des ${amount} BTC envoyés`,
  feeRateWarning: (rate: string, fastest: string): string =>
    `Le taux de frais de ${rate} sat/vB est supérieur au double de l’estimation la plus rapide (${fastest} sat/vB)`,
};
