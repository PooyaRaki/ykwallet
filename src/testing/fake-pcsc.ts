import { FakeContext } from '#src/testing/fake-context.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { PcscFactory } from '#src/core/pcsc/pcsc.types.ts';

/**
 * Builds a PC/SC factory; each call creates a context announcing the next set of readers (the last set repeats).
 *
 * @param {...FakeReader[]} readerSets - Readers per context: the first for discovery, the second for the
 * session.
 *
 * @returns {{ factory: PcscFactory; contexts: FakeContext[] }} The factory, and every context it created so far.
 */
export function fakePcsc(...readerSets: FakeReader[][]): { factory: PcscFactory; contexts: FakeContext[] } {
  const contexts: FakeContext[] = [];
  /**
   * Creates the next context and announces its readers on the next microtask.
   *
   * @returns {FakeContext} The new context.
   */
  const factory: PcscFactory = (): FakeContext => {
    const context = new FakeContext();
    const readers = readerSets[Math.min(contexts.length, readerSets.length - 1)] ?? [];
    contexts.push(context);
    queueMicrotask(() => {
      context.attachAll(readers);
    });
    return context;
  };
  return { factory, contexts };
}
