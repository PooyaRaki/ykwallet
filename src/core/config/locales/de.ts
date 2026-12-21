/** The German text of the configuration. */
export const DE = {
  configNotJson: (path: string): string => `${path} ist kein gültiges JSON`,
  configContext: 'Konfiguration',
  serviceUrl: 'muss eine https-URL sein (http nur für localhost)',
  apiKeyInFile:
    'der API-Schlüssel darf nicht in der Datei stehen: Entfernen Sie ihn und setzen Sie stattdessen YKWALLET_API_KEY',
  apiKeyFormat: 'muss aus sichtbaren ASCII-Zeichen ohne Leerzeichen bestehen',
  environmentContext: 'Umgebung',
  languageFormat: (languages: string): string => `muss eine dieser Sprachen sein: ${languages}`,
  modeFormat: 'muss offline oder online sein',
  bitcoinNetworkFormat: 'muss mainnet oder signet sein',
  chainIdFormat: 'muss eine Chain-ID sein: eine positive Dezimalzahl',
};
