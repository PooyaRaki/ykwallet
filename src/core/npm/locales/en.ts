/** The English text of running npm: the reference every other locale follows. */
export const EN = {
  /** npm failed, or answered nothing, when asked for its global folder. */
  noGlobalFolder:
    'npm did not say where it installs global packages. Check that npm is installed and works, then retry.',
  /** The version to install is not a plain `major.minor.patch`. */
  invalidVersion: 'The version to install is not a release version (major.minor.patch)',
  /** npm failed, its own output already on screen; the command to run by hand follows. */
  installFailed: (command: string): string =>
    `npm could not install the update; its output is above. To install it yourself, run: ${command}`,
};
