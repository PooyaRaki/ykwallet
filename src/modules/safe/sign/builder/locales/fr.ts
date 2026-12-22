/** The French text of the transaction builder of `ykwallet safe sign`. */
export const FR = {
  methodTitle: 'Comment souhaitez-vous fournir la transaction ?',
  methods: [
    'La récupérer auprès du Transaction Service à partir de son safeTxHash (mode en ligne)',
    'Saisir ses champs un par un',
    'Remplir un formulaire, en passant d’un champ à l’autre avec les touches fléchées',
  ],
  methodPrompt: (count: number): string => `Choisissez [1-${count}] : `,
  methodLabel: 'Choix',
  noMethod: 'Aucune façon de fournir la transaction n’a été choisie',
  formTitle: 'Transaction Safe',
  formDone: 'Vérifier et signer',
  addressHint: '0x et 40 chiffres hexadécimaux',
  chainIdHint: 'décimal, p. ex. 1 pour Ethereum',
  safeVersionHint: 'affichée dans Safe{Wallet}, dans les paramètres (Settings)',
  valueHint: 'wei, en décimal',
  dataHint: 'hexadécimal avec le préfixe 0x ; 0x si aucune donnée',
  operationHint: '0 CALL ou 1 DELEGATECALL',
  decimalHint: 'décimal',
  hashHint: '0x et 64 chiffres hexadécimaux, depuis la transaction dans Safe{Wallet}',
};
