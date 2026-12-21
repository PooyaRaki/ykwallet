import { expect, describe, test as it } from 'vitest';
import { fakeBytes, fakePublicKey } from '#src/testing/faker.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { runSetup, setupOutput, cardInReader, writeHeaders, plainSetupAnswers } from '#src/testing/setup-run.ts';

describe('runSetupCommand with a key in the slot', () => {
  it('aborts with nothing written when the slot holds a key and the answer is not "overwrite"', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ publicKey });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], ['y\r', 'n\r']);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(SETUP_MESSAGES.overwriteEthereumKey);
    expect(writeHeaders(card.headers)).toStrictEqual([]);
  });

  it('asks for "overwrite" when the slot holds a key whose fingerprint is all zero', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ publicKey, fingerprint: Buffer.alloc(20) });
    const { exitCode, stderr } = await runSetup([], [[reader]], ['y\r', 'n\r']);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(SETUP_MESSAGES.overwritePrompt);
    expect(stderr).toContain(SETUP_MESSAGES.overwriteEthereumKey);
    expect(writeHeaders(card.headers)).toStrictEqual([]);
  });

  it('asks for "overwrite" when only the authentication slot holds a Bitcoin key, without its address', async () => {
    const authPublicKey = fakePublicKey();
    const { card, reader } = cardInReader({ authPublicKey });
    const { exitCode, stderr } = await runSetup([], [[reader]], ['y\r', 'n\r']);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(SETUP_MESSAGES.overwriteBitcoinKey);
    expect(stderr).toContain(SETUP_MESSAGES.overwriteBitcoinLoss);
    expect(stderr).not.toContain(p2wpkhAddress(authPublicKey, 'mainnet'));
    expect(stderr).not.toContain(SETUP_MESSAGES.overwriteEthereumKey);
    expect(writeHeaders(card.headers)).toStrictEqual([]);
  });

  it('names an authentication key that is not a Bitcoin key, such as an SSH key', async () => {
    const authPublicKey = Buffer.concat([Buffer.from([4]), fakeBytes(64)]);
    const { card, reader } = cardInReader({ authPublicKey });
    const { exitCode, stderr } = await runSetup([], [[reader]], ['y\r', 'n\r']);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(SETUP_MESSAGES.overwriteOtherAuthKey);
    expect(writeHeaders(card.headers)).toStrictEqual([]);
  });

  it('replaces the key in the slot once the user types "overwrite"', async () => {
    const { card, reader } = cardInReader({ publicKey: fakePublicKey() });
    const [select = '', ...rest] = plainSetupAnswers(card.adminPin);
    const { exitCode, stdout } = await runSetup([], [[reader]], [select, 'overwrite\r', ...rest]);
    expect(exitCode).toBe(0);
    expect(stdout).toBe(setupOutput(card));
  });
});
