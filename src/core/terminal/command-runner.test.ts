import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { InteractivePhase } from '#src/core/terminal/terminal.types.ts';
import { runCommand, withRawTerminal, withPromptsIfTerminal } from '#src/core/terminal/command-runner.ts';

describe('runCommand', () => {
  it('answers 0 and writes nothing when the command succeeds', async () => {
    const stderr = new FakeOutput();
    expect(await runCommand(stderr, () => Promise.resolve())).toBe(0);
    expect(stderr.text).toBe('');
  });

  it('answers 1 with one error line when the command fails', async () => {
    const stderr = new FakeOutput();
    const message = faker.lorem.sentence();
    expect(await runCommand(stderr, () => Promise.reject(new Error(message)))).toBe(1);
    expect(stderr.text).toBe(errorLine(message));
  });
});

describe('withRawTerminal', () => {
  it('runs the body in raw mode with the signal handlers installed, then removes both', async () => {
    const terminal = new FakeTerminal();
    const signals = new FakeSignals();
    const value = faker.string.alphanumeric(16);
    let handlersDuringBody = 0;
    const result = await withRawTerminal({ terminal, signals }, (phase: InteractivePhase) => {
      handlersDuringBody = signals.handlerCount();
      expect(phase.terminal).toBeDefined();
      return Promise.resolve(value);
    });
    expect(result).toBe(value);
    expect(handlersDuringBody).toBeGreaterThan(0);
    expect(terminal.rawModes).toStrictEqual([true, false]);
    expect(signals.handlerCount()).toBe(0);
  });

  it('restores the terminal and removes the handlers when the body fails', async () => {
    const terminal = new FakeTerminal();
    const signals = new FakeSignals();
    const message = faker.lorem.sentence();
    await expect(withRawTerminal({ terminal, signals }, () => Promise.reject(new Error(message)))).rejects.toThrow(
      message,
    );
    expect(terminal.rawModes).toStrictEqual([true, false]);
    expect(signals.handlerCount()).toBe(0);
  });

  it('fails before the body runs when stdin is not a terminal', async () => {
    const terminal = new FakeTerminal(false);
    const signals = new FakeSignals();
    let hasRun = false;
    await expect(
      withRawTerminal({ terminal, signals }, () => {
        hasRun = true;
        return Promise.resolve();
      }),
    ).rejects.toThrow();
    expect([hasRun, terminal.rawModes, signals.handlerCount()]).toStrictEqual([false, [], 0]);
  });
});

describe('withPromptsIfTerminal', () => {
  it('gives prompts on a terminal, in raw mode, and restores it', async () => {
    const terminal = new FakeTerminal();
    const io = { terminal, stdout: new FakeOutput(), stderr: terminal.screen, signals: new FakeSignals() };
    const result = faker.lorem.word();
    expect(await withPromptsIfTerminal(io, (prompts) => Promise.resolve(prompts === undefined ? '' : result))).toBe(
      result,
    );
    expect(terminal.rawModes).toStrictEqual([true, false]);
  });

  it('runs without prompts, and without raw mode, when stdin is no terminal', async () => {
    const terminal = new FakeTerminal(false);
    const io = { terminal, stdout: new FakeOutput(), stderr: new FakeOutput(), signals: new FakeSignals() };
    expect(await withPromptsIfTerminal(io, (prompts) => Promise.resolve(prompts))).toBeUndefined();
    expect(terminal.rawModes).toStrictEqual([]);
  });
});
