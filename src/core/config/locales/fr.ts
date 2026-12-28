/** The French text of the configuration. */
export const FR = {
  configNotJson: (path: string): string => `${path} n’est pas un JSON valide`,
  configContext: 'configuration',
  serviceUrl: 'doit être une URL https (http non chiffré uniquement pour localhost)',
  apiKeyFormat: 'doit contenir uniquement des caractères ASCII visibles, sans espace',
  environmentContext: 'variables d’environnement',
  bitcoinNetworkFormat: 'doit être mainnet ou signet',
  chainIdFormat: 'doit être un identifiant de chaîne : un nombre décimal positif',
  noConfigKeyOnCard: (path: string): string =>
    'la YubiKey ne contient aucune clé pour cette configuration (elle a peut-être été réinitialisée). La ' +
    `configuration ne peut pas être lue : supprimez ${path} et définissez à nouveau les services ou, après une réinitialisation, exécutez ykwallet config api-key pour repartir de zéro`,
  configTampered: 'le fichier de configuration a été modifié en dehors de ykwallet, ou chiffré avec une autre clé',
  configNotLatest: (path: string): string =>
    `${path} n’est pas la dernière configuration enregistrée par cette YubiKey : elle a été modifiée, une ` +
    'copie plus ancienne a été remise en place, ou la YubiKey en a enregistré une autre sur un autre ' +
    'ordinateur. Remettez la copie la plus récente à cet endroit, ou supprimez le fichier et définissez à ' +
    'nouveau les services',
  configTempLeftover: (path: string): string =>
    `le fichier de configuration ne correspond pas à la YubiKey, et l’enregistrement inachevé dans ${path} non plus`,
  configPlain: (path: string): string =>
    `${path} n’est pas chiffré, et ykwallet ne lit qu’une configuration qu’il a écrite lui-même. Si vous n’avez pas mis ` +
    'ce fichier là, quelqu’un a remplacé le vôtre. Supprimez-le et définissez à nouveau les services',
  configEncryptAborted: 'Chiffrement annulé : la clé déjà présente sur la YubiKey a été conservée',
  apiKeyContext: 'clé d’API',
  envelopeField: (field: string): string => `${field} n’est pas un base64 valide de la taille attendue`,
};
