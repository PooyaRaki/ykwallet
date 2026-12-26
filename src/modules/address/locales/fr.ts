/** The French text of `ykwallet address`. */
export const FR = {
  usage: 'Utilisation : ykwallet address',
  help:
    'Utilisation : ykwallet address\n' +
    '\n' +
    'Affiche l’adresse Ethereum d’une YubiKey (l’adresse de signataire), puis son adresse Bitcoin (SegWit natif, sur le\n' +
    'réseau défini dans bitcoin.network), une par ligne, chacune dès que la carte a prouvé qu’elle détient cette clé :\n' +
    'après le code PIN utilisateur, la clé signe un défi aléatoire (touchez la YubiKey lorsque cela vous est demandé,\n' +
    'une fois par clé). Rien d’autre n’est signé et aucun serveur n’est contacté : la commande fonctionne donc hors\n' +
    'ligne. Sans configuration utilisable, le réseau est mainnet.\n' +
    '\n' +
    'Une YubiKey dont une seule clé est utilisable n’affiche que l’adresse de cette clé, et un avertissement en donne la\n' +
    'raison. Une carte qui enfreint la politique de la carte, telle que ykwallet safe sign l’applique, est refusée (sans\n' +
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
  noEthereumAddress: (reason: string): string => `Pas d’adresse Ethereum : ${reason}`,
  defaultNetwork: (network: string, reason: string): string =>
    `La configuration est inutilisable, l’adresse Bitcoin est donc pour ${network}, le réseau par défaut : ${reason}`,
  noBitcoinAddress: (reason: string): string => `Pas d’adresse Bitcoin : ${reason}`,
  summary: 'Afficher les adresses Ethereum et Bitcoin d’une YubiKey, prouvées avec le code PIN utilisateur',
};
