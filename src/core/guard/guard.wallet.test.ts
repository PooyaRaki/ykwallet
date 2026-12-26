import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import { GUARD_MESSAGES } from '#src/core/guard/guard.messages.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { anySigner, runBehindGuard } from '#src/testing/guard-run.ts';
import { fakePin, fakeHash, fakeApiKey, fakeReaderName, fakeReaderNames } from '#src/testing/faker.ts';

/**
 * Runs a command on one of two YubiKeys, the PIN typed right.
 *
 * @param {FakeConfig} files - The configuration files on the disk.
 * @param {FakeReader[]} readers - The YubiKeys.
 * @param {number} choice - Which one the person picks, from 1.
 * @param {(wallet: Wallet) => Promise<void>} work - The command.
 *
 * @returns {Promise<number>} The exit code.
 */
async function runOn(
  files: FakeConfig,
  readers: FakeReader[],
  choice: number,
  work: (wallet: Wallet) => Promise<void>,
): Promise<number> {
  const typed = [`${choice}\r`, `${fakePin()}\r`];
  return (await runBehindGuard((guards) => guards.card, { readerSets: [readers], typed, files }, work)).exitCode;
}

describe('a wallet’s settings', () => {
  it('belong to the card the person chose', async () => {
    const files = fakeConfig();
    const readers = fakeReaderNames(2).map((name) => new FakeReader(name, { card: fakeCard() }));
    const apiKey = fakeApiKey();
    const seen: (string | undefined)[] = [];
    /**
     * Notes the API key in a wallet's settings.
     *
     * @param {Wallet} wallet - The wallet.
     */
    async function readKey(wallet: Wallet): Promise<void> {
      seen.push((await wallet.settings.load()).apiKey);
    }

    expect(await runOn(files, readers, 2, (wallet) => wallet.settings.setApiKey(apiKey))).toBe(0);
    expect(await runOn(files, readers, 1, readKey)).toBe(0);
    expect(await runOn(files, readers, 2, readKey)).toBe(0);
    expect(seen).toStrictEqual([undefined, apiKey]);
  });
});

describe('a key with old firmware', () => {
  it.each([
    ['is announced before the review', '05 04 03', true],
    ['is not announced when the firmware is recent', '05 07 02', false],
  ])('%s', async (_name, firmware, isWarned) => {
    const card = fakeCard({ firmware });
    const terminal = new FakeTerminal();
    const typed = ['y\r', `${fakePin()}\r`, `${fakePin()}\r`];
    const screens: string[] = [];

    const run = await runBehindGuard(
      anySigner,
      { readerSets: [[new FakeReader(fakeReaderName(), { card })]], typed, terminal },
      async (wallet) => {
        screens.push(terminal.screen.text);
        await wallet.sign(fakeHash(), () => {
          screens.push(terminal.screen.text);
          return Promise.resolve();
        });
      },
    );

    expect(run.exitCode).toBe(0);
    expect(screens.map((text) => text.includes(GUARD_MESSAGES.warningTitle))).toStrictEqual([false, isWarned]);
  });
});
