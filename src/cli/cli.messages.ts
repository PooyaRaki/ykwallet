import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the `ykwallet` command itself: the reference every other locale follows. */
const EN = {
  /** The routes hold no help route: a wiring mistake, caught when the CLI module is built. */
  noHelpRoute: 'The routes have no help route (a top-level flag route without help text)',
  /** The running Node.js is older than the package supports; the running and the oldest supported versions follow. */
  nodeTooOld: (current: string, minimum: string): string =>
    `ykwallet needs Node.js ${minimum} or later, and this is Node.js ${current}. Install a newer Node.js and run it again.`,
};

/** The text of the `ykwallet` command itself, in the locale of the environment. */
export const CLI_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
