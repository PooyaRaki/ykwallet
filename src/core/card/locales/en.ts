import { PW3_MAX_LENGTH, PW3_MIN_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';

/** The English text of a YubiKey's OpenPGP card: the reference every other locale follows. */
export const EN = {
  /** A card whose signature slot holds no key. */
  emptySlot: 'Signature slot is empty (run ykwallet setup first)',
  /** A card whose signature slot holds a key that is not secp256k1, such as a GPG key. */
  notEthereumKey:
    'The signature slot of this YubiKey holds a key that is not an Ethereum key (a GPG key, say). Run ykwallet setup to ' +
    'replace it with your Ethereum key.',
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
  pinBlocked: 'The user PIN is blocked; unblock it with the admin PIN: run ykwallet config unblock-pin',
  /** Refusal when the PW1 retry counter is 0 on a card without PIN hashing, which ykwallet does not unblock. */
  pinBlockedKdfOff:
    'The user PIN is blocked, and ykwallet cannot unblock it because PIN hashing (KDF) is off; unblock it with the admin ' +
    'PIN: gpg --card-edit, then admin, passwd and option 2 (both PINs cross USB in plaintext)',
  /** Refusal when the PW3 retry counter is 0: it may mean someone tried to guess the admin PIN. */
  adminPinBlocked:
    'The admin PIN is blocked, so someone may have tried to guess it; the card can only be wiped: run ykwallet setup, ' +
    'which offers to wipe it',
  /** Refusal when the PW1 and PW3 retry counters are both 0: only a wipe makes the card usable again. */
  bothPinsBlocked:
    'The user and admin PINs are both blocked; the card can only be wiped: run ykwallet setup, which offers to wipe it',
  /** Prompt for the admin PIN already on the card. */
  adminPinPrompt: 'YubiKey admin PIN: ',
  /** Name of the admin PIN, in errors about it. */
  adminPinLabel: 'Admin PIN',
  /** Refusal for a typed admin PIN of the wrong length; it never shows what was typed. */
  adminPinLength: `The admin PIN must be ${PW3_MIN_LENGTH} to ${PW3_MAX_LENGTH} bytes`,
  /** The name of each PIN, in prompts and errors. */
  pinName: { user: 'user PIN', admin: 'admin PIN' },
  /** Prompts for a new PIN, entered twice; its name is filled in. */
  newPinPrompt: (name: string): string => `New ${name}: `,
  newPinRepeatPrompt: (name: string): string => `Repeat the new ${name}: `,
  newPinLabel: (name: string): string => `New ${name}`,
  /** A new PIN of the wrong length: its name, then the shortest and longest length in bytes. */
  newPinLength: (name: string, minLength: number, maxLength: number): string =>
    `The new ${name} must be ${minLength} to ${maxLength} bytes`,
  /** A new PIN equal to the factory one; its name follows. */
  newPinIsFactory: (name: string): string => `The new ${name} must not be the factory default`,
  /** Shown after the card refuses an admin PIN. */
  wrongAdminPin: 'Wrong admin PIN',
  /** Label of the admin PIN tries line (a colon and the number follow). */
  adminTriesLabel: 'Admin PIN tries left',
};
