import { fakeReaderName } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'bun:test';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { allResetAndReleased } from '#src/testing/sign-run.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { runSetup, writeHeaders, plainSetupAnswers } from '#src/testing/setup-run.ts';

const { PUT_ATTRIBUTES, IMPORT }: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

describe('runSetupCommand session', () => {
  it('refuses a card swapped between discovery and the session, before writing anything', async () => {
    const selected = fakeSetupCard();
    const swapped = fakeSetupCard();
    const readerName = fakeReaderName();
    const discovery = new FakeReader(readerName, { card: selected });
    const session = new FakeReader(readerName, { card: swapped });
    const { exitCode, stderr, contexts } = await runSetup(
      [],
      [[discovery], [session]],
      plainSetupAnswers(selected.adminPin),
    );
    expect(exitCode).toBe(1);
    expect(stderr).toContain('is not the one selected (serial changed)');
    expect(writeHeaders(swapped.headers)).toEqual([]);
    expect(allResetAndReleased([discovery, session], contexts)).toBe(true);
  });

  it('holds a Ctrl+C typed during the key write back until the import is done, then resets and exits 130', async () => {
    const card = fakeSetupCard();
    const terminal = new FakeTerminal();
    const signals = new FakeSignals();
    const interruptingCard = {
      transmit: (apdu: Buffer) => {
        if (apdu.subarray(0, 4).toString('hex').toUpperCase() === PUT_ATTRIBUTES) {
          terminal.type('\u0003');
        }
        return card.transmit(apdu);
      },
    };
    const reader = new FakeReader(fakeReaderName(), { card: interruptingCard });
    // The run never settles: once the signal is handled, the process exits.
    runSetup([], [[reader]], plainSetupAnswers(card.adminPin), { terminal, signals });
    expect(await signals.exited).toBe(130);
    expect(signals.raised).toEqual(['SIGINT']);
    expect(card.headers.at(-1)).toBe(IMPORT);
    expect(card.state.publicKey).toBeDefined();
    expect(reader.dispositions).toEqual([reader.SCARD_RESET_CARD, reader.SCARD_RESET_CARD]);
    expect(terminal.rawModes).toEqual([true, false]);
  });
});
