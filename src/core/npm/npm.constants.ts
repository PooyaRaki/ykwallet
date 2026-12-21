/** The name of this package on npm, and of its folder in a `node_modules`. */
export const PACKAGE_NAME = 'ykwallet';

/** The public npm registry: where releases are published, looked up and installed from. */
export const NPM_REGISTRY_URL = 'https://registry.npmjs.org';

/** The npm program. */
export const NPM_PROGRAM = 'npm';

/** The arguments that print the folder global packages are installed in. */
export const GLOBAL_ROOT_ARGUMENTS: readonly string[] = ['root', '--global'];

/** The arguments of a global install, before the package: no install scripts, and only from the public registry. */
export const INSTALL_ARGUMENTS: readonly string[] = [
  'install',
  '--global',
  '--ignore-scripts',
  `--registry=${NPM_REGISTRY_URL}`,
];

/** `process.platform` on Windows, where npm is a `.cmd` file that only a shell can start. */
export const WINDOWS_PLATFORM = 'win32';
