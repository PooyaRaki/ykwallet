import { localize } from '#src/shared/i18n/localize.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN } from '#src/protocol/openpgp/openpgp.constants.ts';

/** The English text of the card reset: the reference every other locale follows. */
const EN = {
  /** Title of the danger box that warns the card is about to be wiped, by why. */
  wipeWarningTitle: { lastTry: 'Final admin PIN try', blocked: 'Admin PIN blocked' },
  /** First line of the wipe warning, by why. */
  wipeWarningHead: {
    lastTry: 'This is the last admin PIN try. A wrong PIN wipes the OpenPGP app of this YubiKey:',
    blocked: 'The admin PIN is blocked. The card can only be used again once its OpenPGP app is wiped:',
  },
  /** Rest of the wipe warning, one entry per line. */
  wipeWarningBody: [
    'every OpenPGP key on it is deleted (signature, encryption and authentication),',
    'and both PINs go back to the factory values.',
  ],
  /** Starts the wipe warning line naming the key in the signature slot; its address follows. */
  wipeWarningKey: 'The signature slot holds the key of ',
  /** Asked after the wipe warning on a card whose admin PIN is already blocked. */
  wipeQuestion: 'Wipe the card now?',
  /** Shown after the card refuses an admin PIN. */
  wrongAdminPin: 'Wrong admin PIN',
  /** Label of the admin PIN tries line (a colon and the number follow). */
  adminTriesLabel: 'Admin PIN tries left',
  /** Progress line while the card is wiped. */
  resetProgress: 'Wiping the OpenPGP app of the YubiKey…',
  /**
   * Ends a run that wiped the card: setup stops, and the user runs it again. The factory PINs are public protocol
   * defaults, not secrets.
   */
  cardReset:
    'The YubiKey was reset: every OpenPGP key on it is gone and both PINs are the factory defaults ' +
    `(user ${DEFAULT_USER_PIN}, admin ${DEFAULT_ADMIN_PIN}). Run yksafe setup again to set it up.`,
  /** Refusal when the card reset is asked for while the admin PIN still has tries left. */
  resetRefused: 'The admin PIN is not blocked; refusing to reset the card',
  /** Failure when the reset stops before TERMINATE DF: nothing was deleted, and the admin PIN is still blocked. */
  resetStopped:
    'The card reset stopped before anything was deleted: the card did not block its user PIN as expected. Run ' +
    'yksafe setup again to retry, or wipe the card with ykman openpgp reset',
  /** The reset stop, with the card's error after it. */
  resetStoppedBecause: (stopped: string, reason: string): string => `${stopped} (${reason})`,
  /** Failure when the card does not read back blank, with both PINs' tries restored, after the reset. */
  resetUnfinished: 'The card reset did not finish; check the card with ykman openpgp info before using it',
};

/** The text of the card reset, in the locale of the environment. */
export const CARD_RESET_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
