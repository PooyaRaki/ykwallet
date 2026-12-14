/**
 * Makes a promise that never resolves or rejects: awaiting it parks the caller for good, e.g. while the process exits.
 *
 * @returns {Promise<T>} A promise that stays pending.
 */
export function neverSettles<T>(): Promise<T> {
  return new Promise<T>(() => {
    // Never calls resolve or reject.
  });
}
