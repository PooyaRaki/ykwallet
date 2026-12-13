import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of `ykwallet --version`: the reference every other locale follows. */
const EN = {
  /** One line for the overview. */
  summary: 'Show the version',
  /** Help of `ykwallet --version --help`. */
  help: 'Usage: ykwallet --version\n\nPrints the version of ykwallet.',
  /** Something followed the flag. */
  noArguments: 'ykwallet --version takes no arguments. Run ykwallet --help.',
};

/** The text of `ykwallet --version`, in the locale of the environment. */
export const VERSION_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
