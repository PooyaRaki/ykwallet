import { fakeCard } from '#src/testing/fake-card.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';

/**
 * Builds a card whose touch wait is cut short by Ctrl+C typed while no prompt is shown: the card fails once the
 * process has exited.
 *
 * @returns {{ signals: FakeSignals; terminal: FakeTerminal; card: FakeCard }} The signals and terminal to run with,
 * and the card.
 */
export function cancelledAtTouch(): { signals: FakeSignals; terminal: FakeTerminal; card: FakeCard } {
  const signals = new FakeSignals();
  const terminal = new FakeTerminal();
  const card = fakeCard({
    beforeSign: async () => {
      terminal.type('\u0003');
      await signals.exited;
      throw new Error('Card Reader not connected');
    },
  });
  return { signals, terminal, card };
}
