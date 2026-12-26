/** The German text of `ykwallet config`. */
export const DE = {
  summary: 'API-Schlüssel in der verschlüsselten Konfiguration speichern',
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
  usage: (path: string): string => `Aufruf: ykwallet ${path}`,
  noArguments: (usage: string): string => `Keine Argumente erwartet. ${usage}`,
  apiKeyPrompt: 'Safe-API-Schlüssel: ',
  apiKeyLabel: 'API-Schlüssel (Safe)',
  apiKeySaved: 'Der API-Schlüssel ist in der verschlüsselten Konfiguration gespeichert.',
};
