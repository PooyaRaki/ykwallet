/** The French text of `ykwallet btc address`. */
export const FR = {
  usage: 'Utilisation : ykwallet btc address',
  help:
    'Utilisation : ykwallet btc address\n' +
    '\n' +
    'Affiche l’adresse Bitcoin d’une YubiKey (SegWit natif, sur le réseau défini dans bitcoin.network) une fois que la\n' +
    'carte a prouvé qu’elle détient la clé : après le code PIN utilisateur, elle signe un défi aléatoire (touchez la\n' +
    'YubiKey lorsque cela vous est demandé). Rien d’autre n’est signé et aucun serveur n’est contacté : la commande\n' +
    'fonctionne donc hors ligne.\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  noArguments: (usage: string): string => `ykwallet btc address n’accepte aucun argument. ${usage}`,
  proofNotice:
    'Pour prouver qu’elle détient la clé Bitcoin, cette YubiKey signe un défi aléatoire (rien d’autre n’est signé)',
  proven: 'La YubiKey a prouvé qu’elle détient la clé de cette adresse Bitcoin',
  summary: 'Afficher l’adresse Bitcoin d’une YubiKey, prouvée avec le code PIN utilisateur',
};
