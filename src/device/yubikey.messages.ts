import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the YubiKey device layer: the reference every other locale follows. */
const EN = {
  /** No YubiKey showed up in time. */
  notFound: 'No YubiKey found. Run: gpgconf --kill scdaemon',
  /** YubiKeys were found, but none could be read. */
  noUsable: 'No usable YubiKey found. If gpg is running, run: gpgconf --kill scdaemon',
  /** A card whose signature slot holds no key. */
  emptySlot: 'Signature slot is empty (run yksafe setup first)',
  /** The reader of an open session went away; its name follows. */
  gone: (readerName: string): string => `The YubiKey in reader "${readerName}" is no longer connected`,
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
  /** A PIN that stays valid for several signatures. */
  pinValidForMany: 'PIN stays valid for multiple signatures: make it valid for one signature only',
  /** A card without PIN hashing. */
  kdfOff:
    'PIN hashing (KDF) is off: the PIN crosses USB in plaintext; turn it on with gpg --card-edit, then admin and ' +
    'kdf-setup, and set new PINs right after (it resets them)',
};

/** The text of the YubiKey device layer, in the locale of the environment. */
export const YUBIKEY_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
