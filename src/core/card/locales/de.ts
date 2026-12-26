/** The German text of a YubiKey's OpenPGP card. */
export const DE = {
  emptySlot: 'Der Signatur-Slot ist leer (führen Sie zuerst ykwallet setup aus)',
  notEthereumKey:
    'Der Signatur-Slot dieses YubiKeys enthält einen Schlüssel, der kein Ethereum-Schlüssel ist (etwa einen ' +
    'GPG-Schlüssel). Führen Sie ykwallet setup aus, um ihn durch Ihren Ethereum-Schlüssel zu ersetzen.',
  emptyBitcoinSlot:
    'Dieser YubiKey hat keinen Bitcoin-Schlüssel. Führen Sie ykwallet setup erneut mit Ihrer Seed-Phrase aus, um ihn ' +
    'hinzuzufügen.',
  notBitcoinKey:
    'Der Authentifizierungs-Slot dieses YubiKeys enthält einen Schlüssel, der kein Bitcoin-Schlüssel ist (etwa einen ' +
    'SSH- oder GPG-Schlüssel). Führen Sie ykwallet setup aus, um ihn durch Ihren Bitcoin-Schlüssel zu ersetzen.',
  bitcoinSignatureMismatch:
    'Die Signatur des YubiKeys passt nicht zu seinem Bitcoin-Schlüssel; es wurde nichts gesendet',
  notYubiKey: 'Die Karte ist kein YubiKey (GET VERSION abgelehnt)',
  kdfMissing: 'Die Karte hat ihre KDF-Einstellungen nicht gemeldet; die PIN wird nicht gesendet',
  kdfReadFailed: (reason: string): string => `Lesen der KDF-Einstellungen fehlgeschlagen: ${reason}`,
  firmwareContext: 'Firmware-Version',
  oldFirmware: (version: string, minimum: string): string =>
    `Firmware ${version} ist anfällig für EUCLEAK (YSA-2024-03): Der Signaturschlüssel lässt sich bei physischem ` +
    `Zugriff auslesen; verwenden Sie einen YubiKey mit Firmware ${minimum} oder neuer`,
  touchPolicy: (policy: string): string =>
    `Die Touch-Richtlinie für Signaturen ist ${policy}: Jede Signatur muss eine Berührung verlangen (auf on oder fixed setzen)`,
  authenticationTouchPolicy: (policy: string): string =>
    `Die Touch-Richtlinie des Bitcoin-Schlüssels ist ${policy}: Jede Signatur muss eine Berührung verlangen (auf on oder fixed setzen)`,
  pinValidForMany: 'Die PIN bleibt für mehrere Signaturen gültig: Stellen Sie sie auf nur eine Signatur ein',
  kdfOff:
    'PIN-Hashing (KDF) ist aus: Die PIN geht im Klartext über USB; schalten Sie es mit gpg --card-edit, dann admin und ' +
    'kdf-setup ein, und setzen Sie direkt danach neue PINs (sie werden dabei zurückgesetzt)',
  policyRefused: (violations: string): string => `Kartenrichtlinie: ${violations}`,
  oldFirmwareOverrideHint: ' (mit --i-accept-old-firmware trotzdem zulassen)',
  pinBlocked:
    'Die Benutzer-PIN ist gesperrt; entsperren Sie sie mit der Admin-PIN: gpg --card-edit, dann admin, passwd und ' +
    'Option 2',
  adminPinBlocked:
    'Die Admin-PIN ist gesperrt, also hat vielleicht jemand versucht, sie zu erraten; die Karte kann nur noch gelöscht ' +
    'werden: Führen Sie ykwallet setup aus, das die Löschung anbietet',
  bothPinsBlocked:
    'Benutzer-PIN und Admin-PIN sind beide gesperrt; die Karte kann nur noch gelöscht werden: Führen Sie ykwallet ' +
    'setup aus, das die Löschung anbietet',
};
