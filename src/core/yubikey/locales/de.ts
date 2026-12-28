/** The German text of the YubiKey device layer. */
export const DE = {
  notFound: 'Kein YubiKey gefunden. Führen Sie aus: gpgconf --kill scdaemon',
  noUsable: 'Kein verwendbarer YubiKey gefunden. Falls gpg läuft, führen Sie aus: gpgconf --kill scdaemon',
  gone: (readerName: string): string => `Der YubiKey im Leser „${readerName}“ ist nicht mehr verbunden`,
  discoveredTitle: 'Gefundene YubiKeys',
  usingTitle: 'Verwendeter YubiKey',
  unavailable: (reason: string): string => `nicht verfügbar: ${reason}`,
  emptySlotLabel: 'leerer Signatur-Slot',
  keyOnCardLabel: 'Schlüssel auf der Karte',
  keyDetails: (serial: string, firmware: string): string => `Seriennummer ${serial}  Firmware ${firmware}`,
  signerNotFound: (signer: string): string => `Kein gefundener YubiKey hat die Signer-Adresse ${signer}`,
  duplicateIdentity:
    'Zwei verbundene Geräte melden dieselbe Seriennummer oder Adresse; Abbruch (möglicherweise ein gefälschtes Gerät)',
  singleKeyPrompt: (hint: string): string => `Diesen YubiKey verwenden? [${hint}]: `,
  selectKeyPrompt: (count: number): string => `YubiKey auswählen [1-${count}]: `,
  keyChoiceLabel: 'YubiKey-Auswahl',
  noKeySelected: 'Kein YubiKey ausgewählt',
  noCompliantKey: 'Kein verbundener YubiKey erfüllt die Kartenrichtlinie; der Grund steht in der Liste oben',
  pinTriesLabel: 'Verbleibende PIN-Versuche',
  lastPinTryPrompt:
    'Nur noch 1 PIN-Versuch: Eine falsche PIN sperrt die PIN. Geben Sie "yes" ein, um mit der PIN fortzufahren (alles ' +
    'andere bricht ab): ',
  finalPinTryPrompt:
    'Nur noch 1 PIN-Versuch, und die Admin-PIN ist gesperrt: Eine falsche PIN sperrt die PIN endgültig, und die Karte ' +
    'kann dann samt ihren Schlüsseln nur noch gelöscht werden. Geben Sie "yes" ein, um mit der PIN fortzufahren (alles ' +
    'andere bricht ab): ',
  lastAdminPinTryPrompt:
    'Nur noch 1 Versuch für die Admin-PIN: Eine falsche PIN sperrt sie endgültig, und die Karte kann dann samt ihren ' +
    'Schlüsseln nur noch gelöscht werden. Geben Sie "yes" ein, um mit der Admin-PIN fortzufahren (alles andere bricht ' +
    'ab): ',
  pinNotBlocked: 'Die Benutzer-PIN dieses YubiKeys ist nicht gesperrt: Es gibt nichts zu entsperren',
  nothingToUnblock:
    'Kein verbundener YubiKey hat eine Benutzer-PIN, die sich hier entsperren lässt; der Grund steht in der Liste oben',
  lastPinTryAnswer: 'yes',
  lastPinTryLabel: 'Bestätigung des letzten PIN-Versuchs',
  pinEntryAborted: 'PIN-Eingabe vom Benutzer abgebrochen',
  wrongPin: 'Falsche PIN',
  pinPrompt: 'Benutzer-PIN des YubiKeys: ',
  pinLabel: 'PIN',
  touchRequest: 'Berühren Sie Ihren YubiKey…',
  touchRequestOf: (index: number, total: number): string =>
    `Berühren Sie den YubiKey zum Signieren (${index} von ${total})`,
  keyChanged: (readerName: string): string =>
    `Der YubiKey im Leser „${readerName}“ ist nicht der ausgewählte (Seriennummer oder Adresse geändert); Abbruch`,
  configKeyReplace:
    'Dieser YubiKey enthält bereits einen Konfigurationsschlüssel, vielleicht für eine Konfiguration auf einem anderen Computer. Ersetzen (jene Konfiguration ist dann nicht mehr lesbar)?',
  configStartOver:
    'Dieser YubiKey wurde zurückgesetzt, daher ist die Konfiguration auf diesem Computer nicht mehr lesbar. Diese Konfiguration löschen und mit den Voreinstellungen neu beginnen?',
};
