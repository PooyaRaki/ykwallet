import { expect, describe, test as it } from 'vitest';
import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { withAllocations } from '#src/testing/prompt-run.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { SETUP_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { areAllResetAndReleased } from '#src/testing/sign-run.ts';
import { fakeBytes, fakeReaderName } from '#src/testing/faker.ts';
import { isStillPending } from '#src/testing/is-still-pending.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import type { Run, FakeSetupCard } from '#src/testing/testing.types.ts';
import { TOUCH_FIXED_UIF } from '#src/modules/setup/setup.constants.ts';
import { runSetup, writeHeaders, plainSetupAnswers } from '#src/testing/setup-run.ts';

const { PUT_ATTRIBUTES, PUT_AUTH_UIF }: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

/**
 * Starts a setup whose user types Ctrl+C as the key write begins (at PUT DATA of the key attributes).
 *
 * @returns {{ card: FakeSetupCard; terminal: FakeTerminal; signals: FakeSignals; reader: FakeReader; run: Promise<Run> }}
 * The card, the fakes, the reader, and the run, which never settles: once the signal is handled, the process exits.
 */
function interruptKeyWrite(): {
  card: FakeSetupCard;
  terminal: FakeTerminal;
  signals: FakeSignals;
  reader: FakeReader;
  run: Promise<Run>;
} {
  const card = fakeSetupCard();
  const terminal = new FakeTerminal();
  const signals = new FakeSignals();
  const interruptingCard = {
    transmit: (apdu: Buffer): Promise<Buffer> => {
      if (apdu.subarray(0, 4).toString('hex').toUpperCase() === PUT_ATTRIBUTES) {
        terminal.type('\u0003');
      }
      return card.transmit(apdu);
    },
  };
  const reader = new FakeReader(fakeReaderName(), { card: interruptingCard });
  const run = runSetup([], [[reader]], plainSetupAnswers(card.adminPin), { terminal, signals });
  return { card, terminal, signals, reader, run };
}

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
    expect(writeHeaders(swapped.headers)).toStrictEqual([]);
    expect(areAllResetAndReleased([discovery, session], contexts)).toBe(true);
  });

  it('replaces the Resetting Code the card came with by one nobody knows', async () => {
    const known = fakeBytes(32);
    const card = fakeSetupCard({ kdfDo: createKdfDo(fakeBytes).encoded, resettingCode: known });
    const reader = new FakeReader(fakeReaderName(), { card });
    const { exitCode } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(0);
    expect(card.state.resettingCode).toHaveLength(32);
    expect(card.state.resettingCode).not.toStrictEqual(known);
  });

  it('holds a Ctrl+C typed during the key write back until both keys require a touch, then resets and exits 130', async () => {
    const { card, terminal, signals, reader, run } = interruptKeyWrite();
    expect(await signals.exited).toBe(130);
    expect(await isStillPending(run)).toBe(true);
    expect(signals.raised).toStrictEqual(['SIGINT']);
    expect(card.headers.at(-1)).toBe(PUT_AUTH_UIF);
    expect(card.state.uif).toStrictEqual(TOUCH_FIXED_UIF);
    expect(card.state.authUif).toStrictEqual(TOUCH_FIXED_UIF);
    expect(card.state.publicKey).toBeDefined();
    expect(reader.disconnectCount).toBe(2);
    expect(terminal.rawModes).toStrictEqual([true, false]);
  });
});

describe('runSetupCommand session limits', () => {
  it('may send only the setup commands', async () => {
    const card = fakeSetupCard();
    const reader = new FakeReader(fakeReaderName(), { card });
    const { allowlists } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(allowlists).toStrictEqual([SETUP_COMMANDS]);
  });

  it('leaves no PIN in the buffers it allocated', async () => {
    const card = fakeSetupCard();
    const reader = new FakeReader(fakeReaderName(), { card });
    const typed = plainSetupAnswers(card.adminPin);
    const pins = [typed[2], typed[3], typed[5]].map((answer = '') => Buffer.from(answer.slice(0, -1)));
    const { value, buffers } = await withAllocations(() => runSetup([], [[reader]], typed));
    expect(value.exitCode).toBe(0);
    expect(pins.filter((pin) => buffers.some((buffer) => buffer.includes(pin)))).toStrictEqual([]);
  });
});
