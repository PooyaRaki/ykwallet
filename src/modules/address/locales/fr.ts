/** The French text of `ykwallet address`. */
export const FR = {
  usage: 'Utilisation : ykwallet address',
  help:
    'Utilisation : ykwallet address\n' +
    '\n' +
    'Affiche l’adresse Ethereum d’une YubiKey (l’adresse de signataire), puis son adresse Bitcoin (SegWit natif, sur le\n' +
    'réseau défini dans bitcoin.network), une par ligne, une fois que la carte a prouvé qu’elle détient les deux clés :\n' +
    'après le code PIN utilisateur, chaque clé signe un défi aléatoire (touchez la YubiKey lorsque cela vous est\n' +
    'demandé, une fois par clé). Rien d’autre n’est signé et aucun serveur n’est contacté : la commande fonctionne donc\n' +
    'hors ligne.\n' +
    '\n' +
    'Une YubiKey sans clé Bitcoin utilisable n’affiche que son adresse Ethereum, et un avertissement en donne la raison.\n' +
    'Une carte qui enfreint la politique de la carte, telle que ykwallet safe sign l’applique, est refusée (sans\n' +
    'dérogation pour un ancien firmware).\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  noArguments: (usage: string): string => `ykwallet address n’accepte aucun argument. ${usage}`,
  networkNotice: (network: string): string => `Réseau Bitcoin : ${network}`,
  ethereumProofNotice:
    'Pour prouver qu’elle détient la clé Ethereum, cette YubiKey signe un défi aléatoire (rien d’autre n’est signé)',
  ethereumProven: 'La YubiKey a prouvé qu’elle détient la clé de son adresse Ethereum',
  bitcoinProofNotice:
    'Pour prouver qu’elle détient la clé Bitcoin, cette YubiKey signe un défi aléatoire (rien d’autre n’est signé)',
  bitcoinProven: 'La YubiKey a prouvé qu’elle détient la clé de son adresse Bitcoin',
  noBitcoinAddress: (reason: string): string => `Pas d’adresse Bitcoin : ${reason}`,
  summary: 'Afficher les adresses Ethereum et Bitcoin d’une YubiKey, prouvées avec le code PIN utilisateur',
};
