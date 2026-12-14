import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import type { WriteHooks } from '#src/modules/setup/setup.types.ts';
import type { SignalHoldLog, RecordingHooks } from '#src/testing/testing.types.ts';

/**
 * Hooks that run the work straight away and record the progress lines.
 *
 * @returns {RecordingHooks} The hooks and the progress lines.
 */
export function recordingHooks(): RecordingHooks {
  const lines: string[] = [];
  return {
    lines,
    deferWhile: <T>(work: () => Promise<T>): Promise<T> => work(),
    progress: (line: string): void => {
      lines.push(line);
    },
  };
}

/**
 * Logs, in one list, each command header sent to the card and when signals are held back and handled again.
 *
 * @param {Transmit} cardTransmit - Forwards each APDU to the card.
 *
 * @returns {SignalHoldLog} The hooks and the transmit to give the card writer, and the shared log.
 */
export function signalHoldLog(cardTransmit: Transmit): SignalHoldLog {
  const events: string[] = [];
  const hooks: WriteHooks = {
    ...recordingHooks(),
    deferWhile: async <T>(work: () => Promise<T>): Promise<T> => {
      events.push('signals held');
      try {
        return await work();
      } finally {
        events.push('signals handled');
      }
    },
  };
  /**
   * Records each APDU header among the signal events, then forwards it to the card.
   *
   * @param {Buffer} apdu - The command APDU.
   *
   * @returns {Promise<Buffer>} The card's response.
   */
  function transmit(apdu: Buffer): Promise<Buffer> {
    events.push(apdu.subarray(0, 4).toString('hex').toUpperCase());
    return cardTransmit(apdu);
  }
  return { hooks, transmit, events };
}
