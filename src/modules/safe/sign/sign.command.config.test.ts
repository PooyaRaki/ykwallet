import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { runSign, signerOf } from '#src/testing/sign-run.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { Run, FakeCard } from '#src/testing/testing.types.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import { fakePin, fakeSerial, fakeReaderName, fakeReaderNames, fakeSafeTxFixture } from '#src/testing/faker.ts';

const txJson = JSON.stringify(transactionJson(fakeSafeTxFixture()));
const { hash } = parseSigningRequest(txJson);
const pin = fakePin();

/**
 * Signs with a card among others, with the configurations on the run's cards: the choice, the PIN, `sign`, the PIN.
 *
 * @param {FakeCard} card - The card that signs.
 * @param {FakeConfig} config - The configuration files.
 * @param {FakeCard[]} [others] - Other cards connected, after the signing one in the list.
 *
 * @returns {Promise<Run>} The run.
 */
async function signWith(card: FakeCard, config: FakeConfig, others: FakeCard[] = []): Promise<Run> {
  const names = fakeReaderNames(1 + others.length);
  const readers = [card, ...others].map((each, index) => new FakeReader(names[index] ?? '', { card: each }));
  const typed = [others.length === 0 ? 'y\r' : '1\r', `${pin}\r`, 'sign\r', `${pin}\r`];
  return await runSign([txJson], [readers], typed, { configSources: config.sources });
}

/**
 * An encrypted configuration and the card that holds its key.
 *
 * @returns {{ card: FakeCard; config: FakeConfig }} The card and the configuration.
 */
function configCard(): { card: FakeCard; config: FakeConfig } {
  const serial = fakeSerial();
  const config = fakeConfig({ serial, config: {} });
  return { card: fakeCard({ serial, configKeyDo: config.slot.held() }), config };
}

describe('runSignCommand with an encrypted configuration', () => {
  it('asks for the PIN before the transaction, and again after the confirmation to sign', async () => {
    const { card, config } = configCard();
    const run = await signWith(card, config);
    expect(run.exitCode).toBe(0);
    expect(await signerOf(run.stdout, hash)).toBe(card.address);
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(3);
    expect(run.stderr.indexOf(YUBIKEY_MESSAGES.pinPrompt)).toBeLessThan(run.stderr.indexOf('Safe transaction to sign'));
  });

  it('signs with a card that has none, while another card has one', async () => {
    const { card: other, config } = configCard();
    const card = fakeCard();
    const run = await signWith(card, config, [other]);
    expect(run.exitCode).toBe(0);
    expect(await signerOf(run.stdout, hash)).toBe(card.address);
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(3);
    expect(other.verifiedPins).toStrictEqual([]);
  });
});

describe('runSignCommand with a configuration it refuses', () => {
  it.each([
    ['is plain', '{}'],
    ['does not parse', '{'],
  ])('signs nothing when the file %s, before the transaction is shown', async (_name, text) => {
    const card = fakeCard();
    const reader = new FakeReader(fakeReaderName(), { card });
    const run = await runSign([txJson], [[reader]], ['y\r', `${pin}\r`], { config: { text } });
    expect(run.exitCode).toBe(1);
    expect(run.stdout).toBe('');
    expect(run.stderr).not.toContain('Safe transaction to sign');
    expect(card.verifiedPins).toHaveLength(1);
  });
});
