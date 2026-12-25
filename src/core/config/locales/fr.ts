/** The French text of the configuration. */
export const FR = {
  configNotJson: (path: string): string => `${path} n’est pas un JSON valide`,
  configContext: 'configuration',
  serviceUrl: 'doit être une URL https (http non chiffré uniquement pour localhost)',
  apiKeyFormat: 'doit contenir uniquement des caractères ASCII visibles, sans espace',
  environmentContext: 'variables d’environnement',
  modeFormat: 'doit être offline ou online',
  bitcoinNetworkFormat: 'doit être mainnet ou signet',
  chainIdFormat: 'doit être un identifiant de chaîne : un nombre décimal positif',
  noConfigKeyOnCard:
    'la YubiKey ne contient aucune clé pour cette configuration (elle a peut-être été réinitialisée). La configuration ' +
    'ne peut pas être lue : supprimez ykwallet/config.json dans votre dossier de configuration (~/.config par défaut) ' +
    'et définissez à nouveau les services',
  configTampered: 'le fichier de configuration a été modifié en dehors de ykwallet, ou chiffré avec une autre clé',
  configNotLatest:
    'le fichier de configuration n’est pas le dernier écrit par ykwallet : il a été modifié, ou une copie plus ' +
    'ancienne a été remise en place. Si une autre commande ykwallet enregistrait au même moment, relancez celle-ci',
  configTempLeftover: (path: string): string =>
    `le fichier de configuration ne correspond pas à la YubiKey, et l’enregistrement inachevé dans ${path} non plus`,
  configPlain: (path: string): string =>
    `${path} n’est pas chiffré, et ykwallet ne lit qu’une configuration qu’il a écrite lui-même. Si vous n’avez pas mis ` +
    'ce fichier là, quelqu’un a remplacé le vôtre. Supprimez-le et définissez à nouveau les services',
  configAlreadyEncrypted: 'la configuration est déjà chiffrée',
  configNotEncrypted: 'il n’y a pas de configuration chiffrée',
  configEncryptAborted: 'Chiffrement annulé : la clé déjà présente sur la YubiKey a été conservée',
  apiKeyContext: 'clé d’API',
  envelopeField: (field: string): string => `${field} n’est pas un base64 valide de la taille attendue`,
  signerNotConfigCard: (serial: string): string =>
    `Cette YubiKey ne contient pas la clé de la configuration : signez avec la YubiKey ${serial}. Pour signer avec ` +
    'celle-ci, supprimez ykwallet/config.json dans votre dossier de configuration (~/.config par défaut) et définissez ' +
    'à nouveau les services',
};
