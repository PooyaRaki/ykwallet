import type { PcscContext } from '#src/core/pcsc/pcsc-context.types.ts';

/**
 * Closes every reader the context announced, then the context. Each reader runs its own status watcher, which keeps
 * the process alive until that reader is closed; closing only the context leaves them running.
 *
 * @param {PcscContext} pcsc - The context to release; it must not be used afterwards.
 */
export function closePcscContext(pcsc: PcscContext): void {
  for (const reader of Object.values(pcsc.readers)) {
    reader.close();
  }
  pcsc.close();
}
