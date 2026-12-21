import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet btc`: the reference every other locale follows. */
const EN = {
  /** One line for the top overview. */
  summary: 'Receive and send bitcoin with a YubiKey',
};

/** The German text of `ykwallet btc`. */
const DE: typeof EN = {
  summary: 'Bitcoin mit einem YubiKey empfangen und senden',
};

/** The text of `ykwallet btc`, in the locale of the environment. */
export const BTC_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
