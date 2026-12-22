/** The German text of the configuration. */
export const DE = {
  configNotJson: (path: string): string => `${path} ist kein gültiges JSON`,
  configContext: 'Konfiguration',
  serviceUrl: 'muss eine https-URL sein (http nur für localhost)',
  apiKeyInFile:
    'der API-Schlüssel darf nicht in der Datei stehen: Entfernen Sie ihn und setzen Sie stattdessen YKWALLET_API_KEY',
  apiKeyFormat: 'muss aus sichtbaren ASCII-Zeichen ohne Leerzeichen bestehen',
  environmentContext: 'Umgebung',
  modeFormat: 'muss offline oder online sein',
  bitcoinNetworkFormat: 'muss mainnet oder signet sein',
  chainIdFormat: 'muss eine Chain-ID sein: eine positive Dezimalzahl',
  noConfigKeyOnCard:
    'der YubiKey enthält keinen Schlüssel für diese Konfiguration (vielleicht wurde er zurückgesetzt). Die ' +
    'Konfiguration ist nicht lesbar: Löschen Sie ykwallet/config.json in Ihrem Konfigurationsordner ' +
    '(standardmäßig ~/.config), und stellen Sie die Dienste erneut ein',
  configTampered:
    'die Konfigurationsdatei wurde außerhalb von ykwallet geändert oder mit einem anderen Schlüssel verschlüsselt',
  configNotLatest:
    'die Konfigurationsdatei ist nicht die zuletzt von ykwallet geschriebene: Sie wurde bearbeitet, oder eine ältere ' +
    'Kopie wurde zurückgelegt. Falls gleichzeitig ein anderer ykwallet-Befehl gespeichert hat, führen Sie diesen ' +
    'erneut aus',
  configTempLeftover: (path: string): string =>
    `die Konfigurationsdatei passt nicht zum YubiKey, und der unvollständige Speichervorgang in ${path} auch nicht`,
  configPlain: (path: string): string =>
    `${path} ist nicht verschlüsselt, und ykwallet liest nur eine verschlüsselte Konfiguration. Falls Sie die Datei ` +
    'selbst geschrieben haben, führen Sie ykwallet config encrypt aus. Falls ykwallet sie zuvor verschlüsselt hatte, ' +
    'hat jemand die Datei ersetzt: Prüfen Sie zuerst jede Einstellung',
  configNotConfirmed: 'Verschlüsselung abgebrochen: Die Einstellungen wurden nicht bestätigt',
  languageInFile: 'die Sprache steht in language.json im selben Ordner: Verschieben Sie sie dorthin',
  configAlreadyEncrypted: 'die Konfiguration ist bereits verschlüsselt',
  configNotEncrypted: 'es gibt keine verschlüsselte Konfiguration',
  configEncryptAborted: 'Verschlüsselung abgebrochen: Der Schlüssel auf dem YubiKey wurde behalten',
  apiKeyContext: 'API-Schlüssel (Safe)',
  envelopeField: (field: string): string => `${field} ist kein gültiges Base64 der erwarteten Größe`,
  signerNotConfigCard: (serial: string): string =>
    `Dieser YubiKey enthält den Konfigurationsschlüssel nicht: Signieren Sie mit dem YubiKey ${serial}, oder führen Sie zuerst ykwallet config decrypt aus`,
};
