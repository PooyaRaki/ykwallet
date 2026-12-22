/** The German text of `ykwallet config`. */
export const DE = {
  summary: 'Konfiguration ver- oder entschlüsseln oder den API-Schlüssel darin speichern',
  encryptSummary: 'Konfiguration mit einem neuen Schlüssel auf dem YubiKey verschlüsseln',
  encryptHelp:
    'Aufruf: ykwallet config encrypt\n' +
    '\n' +
    'Verschlüsselt ~/.config/ykwallet/config.json mit einem neuen zufälligen Schlüssel. Er liegt zusammen mit einem\n' +
    'Hash der Datei auf dem ausgewählten YubiKey. ykwallet liest nur eine verschlüsselte Konfiguration: Mit\n' +
    'diesem Befehl übernehmen Sie eine von Hand geschriebene. Er zeigt die Einstellungen an und fragt nach, bevor er\n' +
    'sie verschlüsselt. Danach ist die Datei ohne diese Karte und ihre Benutzer-PIN nicht mehr lesbar, und jede\n' +
    'Änderung daran oder eine zurückgelegte ältere Kopie wird abgelehnt. Jedes Speichern schreibt einen neuen Schlüssel.\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  decryptSummary: 'Konfiguration wieder als einfaches JSON schreiben und ihren Schlüssel auf dem YubiKey löschen',
  decryptHelp:
    'Aufruf: ykwallet config decrypt\n' +
    '\n' +
    'Prüft und entschlüsselt ~/.config/ykwallet/config.json mit dem Schlüssel auf dem YubiKey, schreibt die Datei\n' +
    'wieder als einfaches JSON und löscht den Schlüssel auf der Karte. So können Sie die Einstellungen von Hand\n' +
    'bearbeiten oder auf einen anderen YubiKey übertragen: ykwallet lehnt die einfache Datei ab, bis Sie\n' +
    'ykwallet config encrypt ausführen. Ein gespeicherter API-Schlüssel kommt nicht in\n' +
    'die einfache Datei: Setzen Sie YKWALLET_API_KEY erneut.\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  apiKeySummary: 'Den Safe-API-Schlüssel in der verschlüsselten Konfiguration speichern',
  apiKeyHelp:
    'Aufruf: ykwallet config api-key\n' +
    '\n' +
    'Fragt nach dem Safe-API-Schlüssel, ohne ihn anzuzeigen, und speichert ihn in der verschlüsselten Konfiguration.\n' +
    'YKWALLET_API_KEY hat weiterhin Vorrang vor dem gespeicherten Schlüssel.\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  usage: (path: string): string => `Aufruf: ykwallet ${path}`,
  noArguments: (usage: string): string => `Keine Argumente erwartet. ${usage}`,
  encrypted: (serial: string): string =>
    `Die Konfiguration ist mit dem Schlüssel auf dem YubiKey ${serial} verschlüsselt.`,
  decrypted:
    'Die Konfiguration ist wieder einfaches JSON. ykwallet lehnt sie ab, bis Sie Folgendes ausführen: ykwallet config ' +
    'encrypt',
  droppedApiKey:
    'Der gespeicherte API-Schlüssel wurde nicht in die einfache Datei geschrieben: Setzen Sie ihn erneut in ' +
    'YKWALLET_API_KEY.',
  apiKeyPrompt: 'Safe-API-Schlüssel: ',
  apiKeyLabel: 'API-Schlüssel (Safe)',
  apiKeySaved: 'Der API-Schlüssel ist in der verschlüsselten Konfiguration gespeichert.',
};
