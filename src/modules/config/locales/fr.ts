/** The French text of `ykwallet config`. */
export const FR = {
  summary: 'Chiffrer ou déchiffrer la configuration, ou y enregistrer la clé d’API',
  encryptSummary: 'Chiffrer la configuration avec une nouvelle clé enregistrée sur votre YubiKey',
  encryptHelp:
    'Utilisation : ykwallet config encrypt\n' +
    '\n' +
    'Chiffre ~/.config/ykwallet/config.json avec une nouvelle clé aléatoire, enregistrée sur la YubiKey de votre choix\n' +
    'avec une empreinte du fichier. ykwallet ne lit qu’une configuration chiffrée : cette commande y fait entrer celle\n' +
    'que vous avez écrite à la main. Elle affiche les réglages et demande confirmation avant de les chiffrer. Ensuite,\n' +
    'le fichier est illisible sans cette carte et son code PIN utilisateur, et toute modification, ou une copie plus\n' +
    'ancienne remise en place, est refusée. Chaque enregistrement écrit une nouvelle clé.\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  decryptSummary: 'Réécrire la configuration en JSON non chiffré et effacer sa clé de la YubiKey',
  decryptHelp:
    'Utilisation : ykwallet config decrypt\n' +
    '\n' +
    'Vérifie et déchiffre ~/.config/ykwallet/config.json avec la clé de sa YubiKey, le réécrit en JSON non chiffré et\n' +
    'efface la clé de la carte. Servez-vous-en pour modifier les réglages à la main ou les transférer sur une autre\n' +
    'YubiKey : ykwallet refuse le fichier non chiffré tant que vous n’avez pas exécuté ykwallet config encrypt. Une clé\n' +
    'd’API enregistrée n’est pas écrite dans le fichier non chiffré : définissez à nouveau YKWALLET_API_KEY.\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  apiKeySummary: 'Enregistrer la clé d’API Safe dans la configuration chiffrée',
  apiKeyHelp:
    'Utilisation : ykwallet config api-key\n' +
    '\n' +
    'Demande la clé d’API Safe, sans l’afficher, et l’enregistre dans la configuration chiffrée. YKWALLET_API_KEY, si\n' +
    'elle est définie, reste prioritaire sur la clé enregistrée.\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  usage: (path: string): string => `Utilisation : ykwallet ${path}`,
  noArguments: (usage: string): string => `Aucun argument attendu. ${usage}`,
  encrypted: (serial: string): string => `La configuration est chiffrée avec la clé de la YubiKey ${serial}.`,
  decrypted:
    'La configuration est de nouveau en JSON non chiffré. ykwallet la refuse tant que vous n’avez pas exécuté : ' +
    'ykwallet config encrypt',
  droppedApiKey:
    'La clé d’API enregistrée n’a pas été écrite dans le fichier non chiffré : définissez-la à nouveau dans ' +
    'YKWALLET_API_KEY.',
  apiKeyPrompt: 'Clé d’API Safe : ',
  apiKeyLabel: 'Clé d’API',
  apiKeySaved: 'La clé d’API est enregistrée dans la configuration chiffrée.',
};
