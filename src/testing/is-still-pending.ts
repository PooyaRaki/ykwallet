import { setImmediate } from 'node:timers';

/**
 * Tells whether a promise is still pending after every queued microtask and one turn of the event loop.
 *
 * @param {Promise<unknown>} promise - The promise to check; a rejection counts as settled and is handled here.
 *
 * @returns {Promise<boolean>} `true` when the promise has neither resolved nor rejected by then.
 */
export function isStillPending(promise: Promise<unknown>): Promise<boolean> {
  const settled = promise.then(
    () => false,
    () => false,
  );
  const nextTurn = new Promise<boolean>((resolve) => {
    setImmediate(resolve, true);
  });
  return Promise.race([settled, nextTurn]);
}
