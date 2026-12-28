/** The German text of `ykwallet config`. */
export const DE = {
  summary: 'API-Schlüssel speichern oder die Benutzer-PIN entsperren',
  apiKeySummary: 'Den Safe-API-Schlüssel in der verschlüsselten Konfiguration speichern',
  apiKeyHelp:
    'Aufruf: ykwallet config api-key\n' +
    '\n' +
    'Fragt nach dem Safe-API-Schlüssel, ohne ihn anzuzeigen, und speichert ihn in der verschlüsselten Konfiguration\n' +
    'eines YubiKeys, dessen Benutzer-PIN zuerst abgefragt wird.\n' +
    'YKWALLET_API_KEY hat weiterhin Vorrang vor dem gespeicherten Schlüssel.\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  unblockPinSummary: 'Die Benutzer-PIN mit der Admin-PIN entsperren',
  unblockPinHelp:
    'Aufruf: ykwallet config unblock-pin\n' +
    '\n' +
    'Setzt eine neue Benutzer-PIN auf einem YubiKey, dessen Benutzer-PIN nach zu vielen falschen PINs gesperrt ist.\n' +
    'Zuerst wird die Admin-PIN abgefragt, dann zweimal die neue Benutzer-PIN. Die Schlüssel und die verschlüsselte\n' +
    'Konfiguration bleiben unverändert.\n' +
    'Ist auch die Admin-PIN gesperrt, kann der YubiKey nur noch gelöscht werden: Führen Sie ykwallet setup aus.\n' +
    '\n' +
    'Optionen:\n' +
    '  -h, --help   Diese Hilfe anzeigen',
  usage: (path: string): string => `Aufruf: ykwallet ${path}`,
  noArguments: (usage: string): string => `Keine Argumente erwartet. ${usage}`,
  apiKeyPrompt: 'Safe-API-Schlüssel: ',
  apiKeyLabel: 'API-Schlüssel (Safe)',
  apiKeySaved: 'Der API-Schlüssel ist in der verschlüsselten Konfiguration gespeichert.',
  pinUnblocked: 'Die Benutzer-PIN ist entsperrt. Verwenden Sie ab jetzt die neue PIN.',
};
