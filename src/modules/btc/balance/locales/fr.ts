/** The French text of `ykwallet btc balance`. */
export const FR = {
  usage: 'Utilisation : ykwallet btc balance',
  help:
    'Utilisation : ykwallet btc balance\n' +
    '\n' +
    'Affiche l’adresse Bitcoin de la YubiKey, son solde confirmé et non confirmé, et ses sorties non dépensées, de la\n' +
    'plus grande à la plus petite, telles que les indique le serveur Esplora de bitcoin.network. Le code PIN n’est\n' +
    'demandé que pour déverrouiller une configuration enregistrée. Mode en ligne uniquement.\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  noArguments: (usage: string): string => `ykwallet btc balance n’accepte aucun argument. ${usage}`,
  balance: (confirmed: string, unconfirmed: string): string =>
    `Solde  ${confirmed} BTC  (${unconfirmed} non confirmés)`,
  output: (amount: string, outpoint: string, isUnconfirmed: boolean): string =>
    `${amount}  ${outpoint}${isUnconfirmed ? '  [non confirmée]' : ''}`,
  noOutputs: 'Aucune sortie non dépensée',
  summary: 'Afficher le solde Bitcoin et les sorties non dépensées d’une YubiKey (en ligne)',
};
