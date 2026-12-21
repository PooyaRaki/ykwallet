import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of a YubiKey's OpenPGP card: the reference every other locale follows. */
const EN = {
  /** A card whose signature slot holds no key. */
  emptySlot: 'Signature slot is empty (run ykwallet setup first)',
  /** A card whose authentication slot holds no key: set up before Bitcoin support, or never set up. */
  emptyBitcoinSlot: 'This YubiKey has no Bitcoin key. Run ykwallet setup again with your seed phrase to add it.',
  /** A card whose authentication slot holds a key that is not secp256k1, such as an SSH key. */
  notBitcoinKey:
    'The authentication slot of this YubiKey holds a key that is not a Bitcoin key (an SSH or GPG key, say). Run ' +
    'ykwallet setup to replace it with your Bitcoin key.',
  /** An authentication-key signature that does not verify against the slot's public key. */
  bitcoinSignatureMismatch: 'The YubiKey signature does not verify against its Bitcoin key; nothing was sent',
  /** A card that rejects the Yubico GET VERSION command. */
  notYubiKey: 'Card is not a YubiKey (GET VERSION rejected)',
  /** A card new enough for the KDF-DO that did not report it. */
  kdfMissing: 'Card did not report its KDF settings; refusing to send the PIN',
  /** Reading the KDF-DO failed; the card's error follows. */
  kdfReadFailed: (reason: string): string => `Reading the KDF settings failed: ${reason}`,
  /** What `parseWith` validates when the card reports its firmware. */
  firmwareContext: 'firmware version',
  /** Firmware vulnerable to EUCLEAK: the card's version, then the first safe version. */
  oldFirmware: (version: string, minimum: string): string =>
    `Firmware ${version} is vulnerable to EUCLEAK (YSA-2024-03): the signing key can be extracted with physical ` +
    `access; use a YubiKey with firmware ${minimum} or later`,
  /** A touch policy that lets a signature through without a touch; the policy follows. */
  touchPolicy: (policy: string): string =>
    `Signature touch policy is ${policy}: every signature must require a touch (set it to on or fixed)`,
  /** An authentication (Bitcoin) key touch policy that lets a signature through without a touch; the policy follows. */
  authenticationTouchPolicy: (policy: string): string =>
    `Bitcoin key touch policy is ${policy}: every signature must require a touch (set it to on or fixed)`,
  /** A PIN that stays valid for several signatures. */
  pinValidForMany: 'PIN stays valid for multiple signatures: make it valid for one signature only',
  /** A card without PIN hashing. */
  kdfOff:
    'PIN hashing (KDF) is off: the PIN crosses USB in plaintext; turn it on with gpg --card-edit, then admin and ' +
    'kdf-setup, and set new PINs right after (it resets them)',
  /** A card that breaks the card policy, in the key list; its violations follow, separated by `; `. */
  policyRefused: (violations: string): string => `card policy: ${violations}`,
  /** Added to the policy refusal when old firmware is the only gap and the command takes the override. */
  oldFirmwareOverrideHint: ' (override with --i-accept-old-firmware)',
  /** Refusal when the PW1 retry counter is 0 and the admin PIN still works. */
  pinBlocked:
    'The user PIN is blocked; unblock it with the admin PIN: gpg --card-edit, then admin, passwd and option 2',
  /** Refusal when the PW3 retry counter is 0: it may mean someone tried to guess the admin PIN. */
  adminPinBlocked:
    'The admin PIN is blocked, so someone may have tried to guess it; the card can only be wiped: run ykwallet setup, ' +
    'which offers to wipe it',
  /** Refusal when the PW1 and PW3 retry counters are both 0: only a wipe makes the card usable again. */
  bothPinsBlocked:
    'The user and admin PINs are both blocked; the card can only be wiped: run ykwallet setup, which offers to wipe it',
};

/** The German text of a YubiKey's OpenPGP card. */
const DE: typeof EN = {
  emptySlot: 'Der Signatur-Slot ist leer (führen Sie zuerst ykwallet setup aus)',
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

/** The text of a YubiKey's OpenPGP card, in the locale of the environment. */
export const CARD_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
