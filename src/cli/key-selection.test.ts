import { describe, expect, test as it } from 'bun:test';
import { type Hex, getAddress } from 'viem';
import { selectYubiKey } from './key-selection.ts';
import type { DiscoveredYubiKey } from '../types/yubikey.types.ts';
import { RawTerminal } from './raw-terminal.ts';
import { FakeTerminal } from '../testing/fake-terminal.ts';
import { CODE_POINT as CP, char, escaped } from '../testing/unicode.ts';

const addressA: Hex = getAddress(`0x${'a1'.repeat(20)}`);
const addressB: Hex = getAddress(`0x${'b2'.repeat(20)}`);

const keyA: DiscoveredYubiKey = {
  available: true,
  readerName: 'Yubico YubiKey 0',
  serial: '00000001',
  firmwareVersion: { major: 5, minor: 7, patch: 2 },
  address: addressA,
};
const keyB: DiscoveredYubiKey = {
  available: true,
  readerName: 'Yubico YubiKey 2',
  serial: '00000002',
  firmwareVersion: { major: 5, minor: 4, patch: 3 },
  address: addressB,
};
const busy: DiscoveredYubiKey = { available: false, readerName: 'Yubico YubiKey 1', reason: 'Sharing violation' };

const listA = `  1) serial 00000001  firmware 5.7.2  ${addressA}  (Yubico YubiKey 0)`;
const listBusy = '  -) unavailable: Sharing violation  (Yubico YubiKey 1)';
const listB = `  2) serial 00000002  firmware 5.4.3  ${addressB}  (Yubico YubiKey 2)`;

/**
 * Runs the selection with scripted keystrokes.
 *
 * @param keys - Discovered keys.
 * @param signer - `--signer` value.
 * @param typed - Keystrokes for the prompt, if one is expected.
 * @returns The outcome and what was written to stderr.
 */
async function select(
  keys: readonly DiscoveredYubiKey[],
  signer: Hex | undefined,
  typed?: string,
): Promise<{ outcome: unknown; stderr: string }> {
  const terminal = new FakeTerminal();
  if (typed !== undefined) {
    terminal.willType(typed);
  }
  const raw = RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 });
  const outcome = await selectYubiKey(keys, signer, { terminal: raw, stderr: terminal.screen }).catch(
    (error: unknown) => error,
  );
  raw.close();
  return { outcome, stderr: terminal.screen.text };
}

describe('selectYubiKey with --signer', () => {
  it('picks the one key whose address matches, case-insensitively, without prompting', async () => {
    const { outcome, stderr } = await select([keyA, busy, keyB], addressB.toLowerCase() as Hex);
    expect(outcome).toBe(keyB);
    expect(stderr).toBe(`Using YubiKey:\n  *) serial 00000002  firmware 5.4.3  ${addressB}  (Yubico YubiKey 2)\n`);
  });

  it('aborts with the discovered list when no key matches', async () => {
    const other: Hex = `0x${'00'.repeat(20)}`;
    const { outcome, stderr } = await select([keyA, busy], other);
    expect((outcome as Error).message).toBe(`No discovered YubiKey has the signer address ${other}`);
    expect(stderr).toBe(`Discovered YubiKeys:\n${listA}\n${listBusy}\n`);
  });
});

describe('selectYubiKey duplicate identities', () => {
  const duplicateMessage =
    'Two connected devices report the same serial or address; refusing (possible counterfeit device)';

  it.each([
    ['address', { ...keyB, address: addressA.toLowerCase() as Hex }],
    ['serial', { ...keyB, serial: keyA.serial }],
  ])('refuses two usable keys with the same %s, with or without --signer', async (_name, twin) => {
    for (const signer of [addressA, undefined]) {
      // biome-ignore lint/performance/noAwaitInLoops: two runs, one after the other.
      const { outcome, stderr } = await select([keyA, busy, twin], signer, '1\r');
      expect((outcome as Error).message).toBe(duplicateMessage);
      expect(stderr).not.toContain('Select a YubiKey');
    }
  });

  it('does not count an unavailable reader as a duplicate', async () => {
    const { outcome } = await select([keyA, { ...busy, readerName: keyA.readerName }], undefined, 'y\r');
    expect(outcome).toBe(keyA);
  });
});

describe('selectYubiKey without --signer', () => {
  it('lists the keys and takes the number typed', async () => {
    const { outcome, stderr } = await select([keyA, busy, keyB], undefined, '2\r');
    expect(outcome).toBe(keyB);
    expect(stderr).toBe(`Discovered YubiKeys:\n${listA}\n${listBusy}\n${listB}\nSelect a YubiKey [1-2]: 2\n`);
  });

  it.each(['0', '3', '1x', '01', ''])('rejects the choice %p', async (typed) => {
    const { outcome } = await select([keyA, keyB], undefined, `${typed}\r`);
    expect((outcome as Error).message).toStartWith('Invalid YubiKey choice: ');
  });

  it.each(['y', 'Y'])('asks to confirm a single key and accepts %p', async (typed) => {
    const { outcome, stderr } = await select([keyA, busy], undefined, `${typed}\r`);
    expect(outcome).toBe(keyA);
    expect(stderr).toBe(`Discovered YubiKeys:\n${listA}\n${listBusy}\nUse this YubiKey? [y/N]: ${typed}\n`);
  });

  it.each(['n', 'N', ''])('aborts when a single key is not confirmed (%p)', async (typed) => {
    const { outcome } = await select([keyA], undefined, `${typed}\r`);
    expect((outcome as Error).message).toBe('No YubiKey selected');
  });

  it.each([
    ['123456', '******'],
    ['yes', 'y**'],
  ])('masks and rejects %p at the confirmation of a single key', async (typed, echo) => {
    const { outcome, stderr } = await select([keyA], undefined, `${typed}\r`);
    expect((outcome as Error).message).toBe('Invalid YubiKey choice: not an accepted answer');
    expect(stderr).toEndWith(`Use this YubiKey? [y/N]: ${echo}\n`);
  });

  it('masks every character that is not a prefix of a listed key number', async () => {
    const { outcome, stderr } = await select([keyA, keyB], undefined, '123456\r');
    expect((outcome as Error).message).toBe('Invalid YubiKey choice: not an accepted answer');
    expect(stderr).toEndWith('Select a YubiKey [1-2]: 1*****\n');
  });

  it('fails with a hint when no key is usable', async () => {
    const { outcome, stderr } = await select([busy], undefined);
    expect((outcome as Error).message).toBe('No usable YubiKey found. If gpg is running, run: gpgconf --kill scdaemon');
    expect(stderr).toBe(`Discovered YubiKeys:\n${listBusy}\n`);
  });
});

describe('selectYubiKey display safety', () => {
  it('escapes control characters in reader names and failure reasons', async () => {
    const hostile: DiscoveredYubiKey = {
      ...keyA,
      readerName: `Yubico YubiKey${char(CP.ESC)}[2J${char(CP.RIGHT_TO_LEFT_OVERRIDE)}0`,
    };
    const failing: DiscoveredYubiKey = {
      available: false,
      readerName: 'Yubico\rYubiKey 1',
      reason: `card says ${char(CP.ESC)}]0;pwned${char(CP.BEL)}`,
    };
    const { stderr } = await select([hostile, failing], undefined, 'y\r');
    const escapedName = `Yubico YubiKey${escaped(CP.ESC)}[2J${escaped(CP.RIGHT_TO_LEFT_OVERRIDE)}0`;
    expect(stderr).toContain(`  1) serial 00000001  firmware 5.7.2  ${addressA}  (${escapedName})`);
    expect(stderr).toContain(
      `  -) unavailable: card says ${escaped(CP.ESC)}]0;pwned${escaped(CP.BEL)}  (Yubico${escaped(CP.CR)}YubiKey 1)`,
    );
    expect(stderr).not.toContain(char(CP.ESC));
  });
});
