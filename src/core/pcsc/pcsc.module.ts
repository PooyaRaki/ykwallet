import type { PcscModule } from '#src/core/pcsc/pcsc-context.types.ts';
import { createFfiPcscContext } from '#src/core/pcsc/ffi-pcsc-factory.ts';

/**
 * Builds the PC/SC module: contexts backed by the system PC/SC library, loaded through `node:ffi` in a worker thread.
 *
 * @returns {PcscModule} The factory of PC/SC contexts.
 */
export function createPcscModule(): PcscModule {
  return { createContext: createFfiPcscContext };
}
