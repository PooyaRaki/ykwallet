/** The French text of `ykwallet config`. */
export const FR = {
  summary: 'Enregistrer la clé d’API ou débloquer le code PIN utilisateur',
  apiKeySummary: 'Enregistrer la clé d’API Safe dans la configuration chiffrée',
  apiKeyHelp:
    'Utilisation : ykwallet config api-key\n' +
    '\n' +
    'Demande la clé d’API Safe, sans l’afficher, et l’enregistre dans la configuration chiffrée d’une YubiKey, dont le\n' +
    'code PIN utilisateur est demandé en premier. YKWALLET_API_KEY, si elle est définie, reste prioritaire sur la clé\n' +
    'enregistrée.\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  unblockPinSummary: 'Débloquer le code PIN utilisateur avec le code PIN administrateur',
  unblockPinHelp:
    'Utilisation : ykwallet config unblock-pin\n' +
    '\n' +
    'Définit un nouveau code PIN utilisateur sur une YubiKey dont le code PIN utilisateur est bloqué après trop de\n' +
    'codes incorrects. Le code PIN administrateur est demandé en premier, puis, deux fois, le nouveau code PIN\n' +
    'utilisateur. Les clés et la configuration chiffrée restent inchangées.\n' +
    'Si le code PIN administrateur est lui aussi bloqué, la YubiKey ne peut plus qu’être effacée : exécutez\n' +
    'ykwallet setup.\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  usage: (path: string): string => `Utilisation : ykwallet ${path}`,
  noArguments: (usage: string): string => `Aucun argument attendu. ${usage}`,
  apiKeyPrompt: 'Clé d’API Safe : ',
  apiKeyLabel: 'Clé d’API',
  apiKeySaved: 'La clé d’API est enregistrée dans la configuration chiffrée.',
  pinUnblocked: 'Le code PIN utilisateur est débloqué. Utilisez désormais le nouveau code PIN.',
};
