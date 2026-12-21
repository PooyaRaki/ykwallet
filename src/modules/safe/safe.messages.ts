import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet safe`: the reference every other locale follows. */
const EN = {
  /** One line for the top overview. */
  summary: 'Fetch, sign and push Safe multisig transactions',
};

/** The German text of `ykwallet safe`. */
const DE: typeof EN = {
  summary: 'Safe-Multisig-Transaktionen abrufen, signieren und übermitteln',
};

/** The text of `ykwallet safe`, in the locale of the environment. */
export const SAFE_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
