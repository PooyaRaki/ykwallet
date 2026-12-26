import type { Loader } from '#src/shared/async/async.types.ts';

/**
 * Makes the loader of something a test already holds.
 *
 * @param {T} value - What it loads.
 *
 * @returns {Loader<T>} The loader.
 */
export function loaderOf<T>(value: T): Loader<T> {
  return (): Promise<T> => Promise.resolve(value);
}
