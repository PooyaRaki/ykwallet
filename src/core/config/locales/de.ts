/** The German text of the configuration. */
export const DE = {
  configNotJson: (path: string): string => `${path} ist kein gültiges JSON`,
  configContext: 'Konfiguration',
  serviceUrl: 'muss eine https-URL sein (http nur für localhost)',
  apiKeyFormat: 'muss aus sichtbaren ASCII-Zeichen ohne Leerzeichen bestehen',
  environmentContext: 'Umgebung',
  bitcoinNetworkFormat: 'muss mainnet oder signet sein',
  chainIdFormat: 'muss eine Chain-ID sein: eine positive Dezimalzahl',
  noConfigKeyOnCard: (path: string): string =>
    'der YubiKey enthält keinen Schlüssel für diese Konfiguration (vielleicht wurde er zurückgesetzt). Die ' +
    `Konfiguration ist nicht lesbar: Löschen Sie ${path}, und stellen Sie die Dienste erneut ein, oder führen Sie nach einem Zurücksetzen ykwallet config api-key aus, um neu zu beginnen`,
  configTampered:
    'die Konfigurationsdatei wurde außerhalb von ykwallet geändert oder mit einem anderen Schlüssel verschlüsselt',
  configNotLatest: (path: string): string =>
    `${path} ist nicht die Konfiguration, die dieser YubiKey zuletzt gespeichert hat: Sie wurde bearbeitet, ` +
    'eine ältere Kopie wurde zurückgelegt, oder der YubiKey hat auf einem anderen Computer eine andere ' +
    'gespeichert. Legen Sie die neueste Kopie dorthin, oder löschen Sie die Datei, und stellen Sie die ' +
    'Dienste erneut ein',
  configTempLeftover: (path: string): string =>
    `die Konfigurationsdatei passt nicht zum YubiKey, und der unvollständige Speichervorgang in ${path} auch nicht`,
  configPlain: (path: string): string =>
    `${path} ist nicht verschlüsselt, und ykwallet liest nur eine Konfiguration, die es selbst geschrieben hat. Falls ` +
    'die Datei nicht von Ihnen stammt, hat jemand Ihre ersetzt. Löschen Sie sie, und stellen Sie die Dienste erneut ein',
  configEncryptAborted: 'Verschlüsselung abgebrochen: Der Schlüssel auf dem YubiKey wurde behalten',
  apiKeyContext: 'API-Schlüssel (Safe)',
  envelopeField: (field: string): string => `${field} ist kein gültiges Base64 der erwarteten Größe`,
};
