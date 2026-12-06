import type { WipeWarningKind } from '#src/features/setup/setup.types.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN } from '#src/protocol/openpgp/openpgp.constants.ts';

/** Title of the danger box that warns the card is about to be wiped, by why. */
export const WIPE_WARNING_TITLE: Readonly<Record<WipeWarningKind, string>> = {
  lastTry: 'Final admin PIN try',
  blocked: 'Admin PIN blocked',
};

/** First line of the wipe warning, by why. */
export const WIPE_WARNING_HEAD: Readonly<Record<WipeWarningKind, string>> = {
  lastTry: 'This is the last admin PIN try. A wrong PIN wipes the OpenPGP app of this YubiKey:',
  blocked: 'The admin PIN is blocked. The card can only be used again once its OpenPGP app is wiped:',
};

/** Rest of the wipe warning, one entry per line. */
export const WIPE_WARNING_BODY: readonly string[] = [
  'every OpenPGP key on it is deleted (signature, encryption and authentication),',
  'and both PINs go back to the factory values.',
];

/** Starts the wipe warning line naming the key in the signature slot; its address follows. */
export const WIPE_WARNING_KEY = 'The signature slot holds the key of ';

/** Asked after the wipe warning on a card whose admin PIN is already blocked. */
export const WIPE_QUESTION = 'Wipe the card now?';

/** Shown after the card refuses an admin PIN. */
export const WRONG_ADMIN_PIN_MESSAGE = 'Wrong admin PIN';

/** Label of the admin PIN tries line. */
export const ADMIN_TRIES_LABEL = 'Admin PIN tries left';

/** Progress line while the card is wiped. */
export const RESET_PROGRESS = 'Wiping the OpenPGP app of the YubiKey…';

/**
 * Ends a run that wiped the card: setup stops, and the user runs it again. The factory PINs are public protocol
 * defaults, not secrets.
 */
export const CARD_RESET_MESSAGE =
  'The YubiKey was reset: every OpenPGP key on it is gone and both PINs are the factory defaults ' +
  `(user ${DEFAULT_USER_PIN}, admin ${DEFAULT_ADMIN_PIN}). Run yarn setup again to set it up.`;

/** Refusal when the card reset is asked for while the admin PIN still has tries left. */
export const RESET_REFUSED_MESSAGE = 'The admin PIN is not blocked; refusing to reset the card';

/** Failure when the reset stops before TERMINATE DF: nothing was deleted, and the admin PIN is still blocked. */
export const RESET_STOPPED_MESSAGE =
  'The card reset stopped before anything was deleted: the card did not block its user PIN as expected. Run yarn ' +
  'setup again to retry, or wipe the card with ykman openpgp reset';

/** Failure when the card does not read back blank, with both PINs' tries restored, after the reset. */
export const RESET_UNFINISHED_MESSAGE =
  'The card reset did not finish; check the card with ykman openpgp info before using it';

/** Tries each PIN has on a card fresh from a reset. */
export const FACTORY_PIN_TRIES = 3;
