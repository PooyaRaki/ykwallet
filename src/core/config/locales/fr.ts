/** The French text of the configuration. */
export const FR = {
  configNotJson: (path: string): string => `${path} n’est pas un JSON valide`,
  configContext: 'configuration',
  serviceUrl: 'doit être une URL https (http non chiffré uniquement pour localhost)',
  apiKeyInFile:
    'la clé d’API ne doit pas être enregistrée dans le fichier : supprimez-la et définissez plutôt YKWALLET_API_KEY',
  apiKeyFormat: 'doit contenir uniquement des caractères ASCII visibles, sans espace',
  environmentContext: 'variables d’environnement',
  languageFormat: (languages: string): string => `doit être l’une de ces langues : ${languages}`,
  modeFormat: 'doit être offline ou online',
  bitcoinNetworkFormat: 'doit être mainnet ou signet',
  chainIdFormat: 'doit être un identifiant de chaîne : un nombre décimal positif',
};
