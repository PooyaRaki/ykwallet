import { setImmediate } from 'node:timers';

/**
 * Waits for a promise to settle, either way.
 *
 * @param {Promise<unknown>} promise - The promise to wait for; a rejection is handled here.
 *
 * @returns {Promise<false>} `false`, once the promise has resolved or rejected.
 */
async function isPendingOnceSettled(promise: Promise<unknown>): Promise<false> {
  try {
    await promise;
  } catch {
    // A rejection counts as settled.
  }
  return false;
}

/**
 * Tells whether a promise is still pending after every queued microtask and one turn of the event loop.
 *
 * @param {Promise<unknown>} promise - The promise to check; a rejection counts as settled and is handled here.
 *
 * @returns {Promise<boolean>} `true` when the promise has neither resolved nor rejected by then.
 */
export function isStillPending(promise: Promise<unknown>): Promise<boolean> {
  const nextTurn = new Promise<boolean>((resolve) => {
    setImmediate(resolve, true);
  });
  return Promise.race([isPendingOnceSettled(promise), nextTurn]);
}
