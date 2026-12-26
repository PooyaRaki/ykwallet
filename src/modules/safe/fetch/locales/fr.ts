/** The French text of `ykwallet safe fetch`. */
export const FR = {
  usage: 'Utilisation : ykwallet safe fetch <safeTxHash> --chain-id <id>',
  help:
    'Utilisation : ykwallet safe fetch <safeTxHash> --chain-id <id>\n' +
    '\n' +
    'Récupère une transaction Safe en attente auprès du Safe Transaction Service de la chaîne, et l’affiche sous la\n' +
    'forme du JSON de transaction qu’accepte ykwallet safe sign. Le service n’est pas considéré comme fiable : la\n' +
    'transaction est validée, et refusée si le hash de ses champs n’est pas le safeTxHash que vous avez demandé.\n' +
    '\n' +
    'Une YubiKey et son code PIN utilisateur sont demandés en premier : les services sont dans sa configuration. La\n' +
    'première fois qu’une chaîne est utilisée, son Transaction Service vous est demandé et y est enregistré (voir\n' +
    'docs/services.md).\n' +
    '\n' +
    'Options :\n' +
    '  --chain-id <id>   La chaîne du Safe, p. ex. 1 pour Ethereum\n' +
    '  -h, --help        Afficher cette aide',
  oneHash: (usage: string): string => `Un seul argument safeTxHash attendu, ni plus ni moins. ${usage}`,
  noChainId: (usage: string): string => `--chain-id est obligatoire. ${usage}`,
  options: {
    'chain-id': 'La chaîne du Safe, p. ex. 1 pour Ethereum',
  },
  summary: 'Récupérer une transaction Safe en attente au format JSON pour ykwallet safe sign',
};
