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
  configCardMissing: (serial: string): string =>
    `Die Konfiguration ist mit einem Schlüssel auf dem YubiKey mit der Seriennummer ${serial} verschlüsselt: Schließen ` +
    'Sie diesen YubiKey an. Falls er verloren ist oder gelöscht wurde, ist die Konfiguration nicht mehr lesbar: Löschen ' +
    'Sie ykwallet/config.json in Ihrem Konfigurationsordner (standardmäßig ~/.config), und stellen Sie die Dienste ' +
    'erneut ein',
  configCardUnreadable: (readers: string): string => `. Nicht lesbare Leser: ${readers}`,
  configNeedsTerminal:
    'Die Konfiguration ist verschlüsselt: Führen Sie den Befehl in einem Terminal aus, um die Benutzer-PIN des ' +
    'YubiKeys einzugeben',
  configKeyReplace:
    'Dieser YubiKey enthält bereits einen Konfigurationsschlüssel, vielleicht für eine andere Konfiguration. Ersetzen (jene Konfiguration ist dann nicht mehr lesbar)?',
  offerEncryptionPrompt:
    'Die Konfiguration mit einem Schlüssel auf Ihrem YubiKey verschlüsseln? Geben Sie "yes", "no" (beim nächsten Mal ' +
    'erneut fragen) oder "never" (nie fragen) ein: ',
  offerEncryptionLabel: 'Antwort',
  offerEncryptionAnswers: { yes: 'yes', yesShort: 'y', notNow: 'no', never: 'never' },
};
