import type { OptionTypes } from '#src/core/router/router.types.ts';
import { PACKAGE_NAME, NPM_REGISTRY_URL } from '#src/core/npm/npm.constants.ts';

/** Where the npm registry describes every release of this package. */
export const PACKAGE_URL: string = `${NPM_REGISTRY_URL}/${PACKAGE_NAME}`;

/** The headers of the request to the registry. */
export const REGISTRY_HEADERS: Readonly<Record<string, string>> = { accept: 'application/json' };

/** The version that only reserves the package's name on npm, before the first release. */
export const PLACEHOLDER_VERSION = '0.0.0';

/** The HTTP status of a package the registry does not know. */
export const NOT_FOUND_STATUS = 404;

/** The path that reaches `ykwallet update`, for the `--help` hint of an argument error. */
export const UPDATE_PATH: readonly string[] = ['update'];

/** The options `ykwallet update` declares: none. */
export const UPDATE_OPTIONS: OptionTypes = {};

/** One day, in milliseconds. */
export const DAY_MS: number = 24 * 60 * 60 * 1000;

/** How old a release must be, in days, to be offered without a warning: this project's own wait for dependencies. */
export const SETTLED_AFTER_DAYS = 7;

/** The page of a release on GitHub, before its version. */
export const RELEASE_PAGE_PREFIX = 'https://github.com/PooyaRaki/ykwallet/releases/tag/v';

/** The guide to verifying a release. */
export const VERIFY_GUIDE_URL = 'https://github.com/PooyaRaki/ykwallet/blob/main/docs/verify.md';
