/** The English text of the PIN guard: the reference every other locale follows. */
export const EN = {
  /** The command succeeded, but the final card reset, which forgets the PIN, failed. */
  closeFailed: 'ykwallet could not lock the YubiKey when it finished: if it is still connected, unplug it',
  /** Title of the danger box when `--i-accept-old-firmware` lets old firmware sign. */
  warningTitle: 'WARNING',
  /** Shown in a danger box when `--i-accept-old-firmware` lets a card with EUCLEAK-vulnerable firmware sign. */
  oldFirmwareWarning:
    '--i-accept-old-firmware given: signing with firmware whose key can be extracted with physical access',
};
