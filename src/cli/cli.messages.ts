import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the `ykwallet` command itself: the reference every other locale follows. */
const EN = {
  /** The routes hold no help route: a wiring mistake, caught when the CLI module is built. */
  noHelpRoute: 'The routes have no help route (a top-level flag route without help text)',
  /** The running Node.js is older than the package supports; the running and the oldest supported versions follow. */
  nodeTooOld: (current: string, minimum: string): string =>
    `ykwallet needs Node.js ${minimum} or later, and this is Node.js ${current}. Install a newer Node.js and run it again.`,
  /** A command that runs only online was run offline; the command's path follows. */
  onlineOnly: (path: readonly string[]): string =>
    `${['ykwallet', ...path].join(' ')} works only in online mode, and ykwallet is offline. Switch to online mode with: ykwallet mode online`,
  /** A command that runs only offline was run online; the command's path follows. */
  offlineOnly: (path: readonly string[]): string =>
    `${['ykwallet', ...path].join(' ')} works only in offline mode, and ykwallet is online. Switch to offline mode with: ykwallet mode offline`,
};

/** The text of the `ykwallet` command itself, in the locale of the environment. */
export const CLI_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
