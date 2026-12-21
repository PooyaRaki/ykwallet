import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of running npm: the reference every other locale follows. */
const EN = {
  /** npm failed, or answered nothing, when asked for its global folder. */
  noGlobalFolder:
    'npm did not say where it installs global packages. Check that npm is installed and works, then retry.',
  /** The version to install is not a plain `major.minor.patch`. */
  invalidVersion: 'The version to install is not a release version (major.minor.patch)',
  /** npm failed, its own output already on screen; the command to run by hand follows. */
  installFailed: (command: string): string =>
    `npm could not install the update; its output is above. To install it yourself, run: ${command}`,
};

/** The German text of running npm. */
const DE: typeof EN = {
  noGlobalFolder:
    'npm hat nicht angegeben, wo es globale Pakete installiert. Prüfen Sie, ob npm installiert ist und funktioniert, ' +
    'und versuchen Sie es dann erneut.',
  invalidVersion: 'Die zu installierende Version ist keine Release-Version (major.minor.patch)',
  installFailed: (command: string): string =>
    `npm konnte das Update nicht installieren; die Ausgabe von npm steht oben. Um es selbst zu installieren, führen Sie aus: ${command}`,
};

/** The text of running npm, in the locale of the environment. */
export const NPM_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
