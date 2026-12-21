/**
 * Waits for a promise and hands back what it settled with, so a test can inspect a rejection like a value.
 *
 * @param {Promise<unknown>} promise - The promise to wait for.
 *
 * @returns {Promise<unknown>} The value it resolved to, or the reason it rejected with.
 */
export async function resultOrError(promise: Promise<unknown>): Promise<unknown> {
  try {
    return await promise;
  } catch (error) {
    return error;
  }
}
