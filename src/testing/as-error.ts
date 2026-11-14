/**
 * Narrows a caught value to an `Error`, failing the test if it is anything else.
 *
 * @param {unknown} value - The caught value.
 *
 * @returns {Error} The same value, typed as an `Error`.
 * @throws {TypeError} If the value is not an `Error`.
 */
export function asError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  throw new TypeError(`Expected an Error, got ${String(value)}`);
}
