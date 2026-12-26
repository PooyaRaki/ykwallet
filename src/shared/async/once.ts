import type { Loader } from '#src/shared/async/async.types.ts';

/**
 * Makes a loader run once, however often it is called.
 *
 * @param {Loader<T>} load - Loads the value.
 *
 * @returns {Loader<T>} A loader that calls `load` the first time and gives the same promise every time after, also when
 * it was rejected.
 */
export function once<T>(load: Loader<T>): Loader<T> {
  let loaded: Promise<T> | undefined;
  return (): Promise<T> => {
    loaded ??= load();
    return loaded;
  };
}
