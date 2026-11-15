/**
 * Gets the message of anything that was thrown.
 *
 * @param {unknown} error - Whatever was thrown.
 *
 * @returns {string} `Error.message` for an error, `String(error)` for anything else.
 */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
