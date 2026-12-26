/** The French text of `ykwallet btc send`. */
export const FR = {
  usage: 'Utilisation : ykwallet btc send <adresse> <montant|max> [--fee-rate <sat/vB>]',
  help:
    'Utilisation : ykwallet btc send <adresse> <montant|max> [--fee-rate <sat/vB>]\n' +
    '\n' +
    'Envoie des bitcoins depuis l’adresse de la YubiKey. Le montant est en BTC avec un point décimal (par exemple\n' +
    '0.015), ou max pour tout ce qui est confirmé, moins les frais. Seules les sorties confirmées sont dépensées, la\n' +
    'monnaie revient à la même adresse et la transaction signale replace-by-fee. Le paiement est affiché avant toute\n' +
    'signature et n’est envoyé que si vous répondez y. Le code PIN utilisateur est demandé au\n' +
    'début, puis de nouveau après ce y ; vient ensuite un toucher par entrée.\n' +
    '\n' +
    'Options :\n' +
    '  --fee-rate <sat/vB>   Taux de frais, au moins 1 (par défaut : l’estimation du serveur à 3 blocs)\n' +
    '  -h, --help            Afficher cette aide',
  twoArguments: (usage: string): string => `ykwallet btc send attend une adresse et un montant. ${usage}`,
  feeRateFormat: '--fee-rate doit être un nombre en sat/vB avec un point décimal, au moins 1, par exemple 4 ou 2.5',
  confirmTitle: 'Paiement',
  toLine: (address: string): string => `À        ${address}`,
  amountLine: (amount: string): string => `Montant  ${amount} BTC`,
  feeLine: (sats: string, rate: string): string => `Frais    ${sats} sat (${rate} sat/vB)`,
  changeLine: (amount: string): string => `Monnaie  ${amount} BTC renvoyés à l’adresse de cette YubiKey`,
  noChangeLine: 'Monnaie  aucune',
  inputsLine: (count: number): string => `Entrées  ${count} (un toucher pour chacune)`,
  confirmQuestion: 'Signer et envoyer ce paiement ?',
  aborted: 'Rien n’a été signé ni envoyé',
  estimateTooHigh: (estimate: string, maximum: string): string =>
    `Le serveur estime un taux de frais de ${estimate} sat/vB, au-dessus des ${maximum} sat/vB que ykwallet accepte de ` +
    'lui-même. Vérifiez le taux actuel auprès d’une source de confiance et indiquez-le avec --fee-rate',
  signetWarning:
    'Cette clé contrôle aussi votre adresse mainnet, et un serveur signet malhonnête pourrait obtenir une signature qui ' +
    'dépense les bitcoins qui s’y trouvent. Pour signet, utilisez une carte avec sa propre phrase de récupération',
  checkingOutputs: (count: number): string => `Vérification des sorties à dépenser (${count})…`,
  sending: (txid: string): string =>
    `Envoi du paiement. En cas d’interruption, recherchez ${txid} dans un explorateur de blocs avant de le renvoyer`,
  maybeSent: (txid: string): string =>
    'Le paiement est signé et a peut-être atteint le serveur : il peut donc encore aboutir. Recherchez ' +
    `${txid} dans un explorateur de blocs. S’il y figure, ne le renvoyez pas. S’il n’y figure toujours pas au bout d’une ` +
    'heure, ne le renvoyez pas directement non plus : les deux paiements pourraient aboutir. Envoyez d’abord tous vos ' +
    'bitcoins à votre propre adresse (ykwallet btc send <votre adresse> max) et attendez la confirmation. Payez ensuite ' +
    'à nouveau, mais seulement si le premier paiement ne figure toujours pas dans l’explorateur',
  broadcastRefused: (reason: string, txid: string): string =>
    `Le serveur a refusé le paiement : ${reason}. Il l’a peut-être tout de même conservé ; recherchez ${txid} dans un ` +
    'explorateur de blocs avant de le renvoyer',
  options: {
    'fee-rate': 'Taux de frais en sat/vB, au moins 1 (par défaut : l’estimation du serveur à 3 blocs)',
  },
  summary: 'Envoyer des bitcoins depuis une YubiKey',
};
