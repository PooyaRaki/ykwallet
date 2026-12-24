import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { runSign, signerOf } from '#src/testing/sign-run.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { Run, FakeCard } from '#src/testing/testing.types.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import { fakePin, fakeSerial, fakeReaderName, fakeReaderNames, fakeSafeTxFixture } from '#src/testing/faker.ts';

const txJson = JSON.stringify(transactionJson(fakeSafeTxFixture()));
const { hash } = parseSigningRequest(txJson);
const pin = fakePin();

/**
 * Signs with the only card, which holds the key of an encrypted configuration: the PIN, yes to the card, `sign`, and
 * the PIN again.
 *
 * @returns {Promise<{ run: Run; card: FakeCard }>} The run and the card.
 */
async function signWithConfigCard(): Promise<{ run: Run; card: FakeCard }> {
  const serial = fakeSerial();
  const config = fakeConfig({ serial, config: {} });
  const card = fakeCard({ serial, configKeyDo: config.store.held() });
  const reader = new FakeReader(fakeReaderName(), { card });
  const typed = [`${pin}\r`, 'y\r', 'sign\r', `${pin}\r`];
  return { run: await runSign([txJson], [[reader]], typed, { configSources: config.sources }), card };
}

describe('runSignCommand with an encrypted configuration', () => {
  it('asks for the PIN before the transaction to unlock it, and again after the confirmation to sign', async () => {
    const { run, card } = await signWithConfigCard();
    expect(run.exitCode).toBe(0);
    expect(await signerOf(run.stdout, hash)).toBe(card.address);
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(3);
    expect(run.stderr.indexOf(YUBIKEY_MESSAGES.pinPrompt)).toBeLessThan(run.stderr.indexOf('Safe transaction to sign'));
    expect(card.headers.filter((header) => header.startsWith('002000'))).toStrictEqual(['00200082', '00200081']);
  });

  it('refuses a signing card other than the one holding the configuration key', async () => {
    const serial = fakeSerial();
    const config = fakeConfig({ serial, config: {} });
    const holder = fakeCard({ serial, configKeyDo: config.store.held() });
    const signer = fakeCard();
    const [holderReader = '', signerReader = ''] = fakeReaderNames(2);
    const readers = [new FakeReader(holderReader, { card: holder }), new FakeReader(signerReader, { card: signer })];
    const run = await runSign([txJson, '--signer', signer.address], [readers], [`${pin}\r`], {
      configSources: config.sources,
    });
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toEndWith(errorLine(CONFIG_MESSAGES.signerNotConfigCard(holder.serial)));
    expect(signer.headers).not.toContain('00200081');
  });
});

describe('runSignCommand with a configuration it refuses', () => {
  it.each([
    ['is plain', '{}'],
    ['does not parse', '{'],
  ])('signs nothing when the file %s, before any card is used', async (_name, text) => {
    const card = fakeCard();
    const reader = new FakeReader(fakeReaderName(), { card });
    const run = await runSign([txJson], [[reader]], [], { config: { text } });
    expect(run.exitCode).toBe(1);
    expect(run.stdout).toBe('');
    expect(card.headers).toStrictEqual([]);
  });
});
