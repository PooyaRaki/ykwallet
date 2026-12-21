import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the sealed secret: the reference every other locale follows. */
const EN = {
  /** Opening a secret after `destroy`. */
  destroyed: 'Secret destroyed',
  /** Opening a secret into a buffer that cannot hold it. */
  targetTooSmall: 'Target too small for the secret',
};

/** The German text of the sealed secret. */
const DE: typeof EN = {
  destroyed: 'Das Geheimnis wurde vernichtet',
  targetTooSmall: 'Das Ziel ist zu klein für das Geheimnis',
};

/** The text of the sealed secret, in the locale of the environment. */
export const SECRETS_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
