/** The French text of `ykwallet config`. */
export const FR = {
  summary: 'Enregistrer la clé d’API dans la configuration chiffrée',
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
  usage: (path: string): string => `Utilisation : ykwallet ${path}`,
  noArguments: (usage: string): string => `Aucun argument attendu. ${usage}`,
  apiKeyPrompt: 'Clé d’API Safe : ',
  apiKeyLabel: 'Clé d’API',
  apiKeySaved: 'La clé d’API est enregistrée dans la configuration chiffrée.',
};
