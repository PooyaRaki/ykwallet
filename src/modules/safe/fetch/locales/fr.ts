/** The French text of `ykwallet safe fetch`. */
export const FR = {
  usage: 'Utilisation : ykwallet safe fetch <safeTxHash> [--chain-id <id>]',
  help:
    'Utilisation : ykwallet safe fetch <safeTxHash> [--chain-id <id>]\n' +
    '\n' +
    'Récupère une transaction Safe en attente auprès du Safe Queue Service, qui trouve sa chaîne, et l’affiche sous la\n' +
    'forme du JSON de transaction qu’accepte ykwallet safe sign. Le service n’est pas considéré comme fiable : la\n' +
    'transaction est validée, et refusée si le hash de ses champs n’est pas le safeTxHash que vous avez demandé.\n' +
    'Aucun autre service n’est interrogé pour la transaction.\n' +
    '\n' +
    'Une YubiKey et son code PIN utilisateur sont demandés en premier : les services sont dans sa configuration. Un\n' +
    'service pas encore défini vous est demandé et y est enregistré : le Queue Service, et le Transaction Service de\n' +
    'la chaîne, qui donne la version du Safe (voir docs/services.md).\n' +
    '\n' +
    'Options :\n' +
    '  --chain-id <id>   Refuser une transaction sur une autre chaîne\n' +
    '  -h, --help        Afficher cette aide',
  oneHash: (usage: string): string => `Un seul argument safeTxHash attendu, ni plus ni moins. ${usage}`,
  options: {
    'chain-id': 'Refuser une transaction sur une autre chaîne',
  },
  summary: 'Récupérer une transaction Safe en attente au format JSON pour ykwallet safe sign',
};
