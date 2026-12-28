import { zeroAddress } from 'viem';
import { faker } from '@faker-js/faker';
import { runSafe } from '#src/testing/safe-run.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { afterPin } from '#src/testing/screen-text.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { cardReader } from '#src/testing/card-reader.ts';
import { transactionAnswers } from '#src/testing/service-answers.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { SAFE_TX_MESSAGES } from '#src/modules/safe/tx/tx.messages.ts';
import { FETCH_PATH } from '#src/modules/safe/fetch/fetch.constants.ts';
import { request, oldSafeTxHash } from '#src/testing/safe-tx-fixture.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { VALIDATION_MESSAGES } from '#src/shared/validation/validation.messages.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import {
  fakePin,
  fakeFlag,
  fakeHash,
  fakeApiKey,
  fakeAddress,
  fakeChainId,
  fakeServiceUrl,
  fakeSafeTxFixture,
} from '#src/testing/faker.ts';

const fixture = fakeSafeTxFixture();

/**
 * Runs `ykwallet safe fetch` against fake services configured for one chain, with a YubiKey and its PIN.
 *
 * @param {readonly string[]} args - The arguments after `fetch`.
 * @param {readonly FakeHttpAnswer[]} answers - The services' answers, in order.
 * @param {Readonly<Record<string, unknown>>} [config] - The configuration file (default: no service).
 * @param {string} [apiKey] - `YKWALLET_API_KEY`, if set.
 *
 * @returns {Promise<{ exitCode: number; stdout: string; stderr: string; urls: string[] }>} The exit code, the
 * outputs (stderr from the PIN on) and the URLs requested.
 */
async function runFetch(
  args: readonly string[],
  answers: readonly FakeHttpAnswer[],
  config?: Readonly<Record<string, unknown>>,
  apiKey?: string,
): Promise<{ exitCode: number; stdout: string; stderr: string; urls: string[] }> {
  const environment = apiKey === undefined ? {} : { YKWALLET_API_KEY: apiKey };
  const http = new FakeHttp(answers);
  const typed = ['y\r', `${fakePin()}\r`];
  const { exitCode, stdout, stderr } = await runSafe(['fetch', ...args], [[cardReader()]], typed, {
    http,
    config: { config: { ...config }, environment },
  });
  return { exitCode, stdout, stderr: afterPin(stderr), urls: http.requests.map(({ url }) => url) };
}

describe('runFetchCommand', () => {
  it('prints the pending transaction as JSON that ykwallet safe sign accepts, with the hash asked for', async () => {
    const chainId = fakeChainId();
    const [queueService, txService] = [fakeServiceUrl(), fakeServiceUrl()];
    const { hash } = request(fixture, { chainId });
    const { exitCode, stdout, stderr, urls } = await runFetch(
      [hash],
      transactionAnswers(fixture, chainId),
      { queueService, txServices: { [chainId]: txService } },
      fakeApiKey(),
    );
    expect(stderr).toBe('');
    expect(exitCode).toBe(0);
    expect(urls).toStrictEqual([
      `${queueService}/api/v1/multisig-transactions/${hash}`,
      `${txService}/api/v1/safes/${fixture.safeAddress}/`,
    ]);
    expect(stdout).toEndWith('}\n');
    expect(JSON.parse(stdout)).toMatchObject({
      chainId,
      safeVersion: '1.4.1',
      gasToken: zeroAddress,
      safeTxHash: hash,
    });
    expect(parseSigningRequest(stdout).hash).toBe(hash);
  });
});

describe('runFetchCommand validation', () => {
  it('refuses a transaction the service changed, before printing it', async () => {
    const chainId = fakeChainId();
    const { hash } = request(fixture, { chainId });
    const config = { queueService: fakeServiceUrl(), txServices: { [chainId]: fakeServiceUrl() } };
    const to = fakeAddress();
    const answers = transactionAnswers(fixture, chainId, { to });
    const { exitCode, stdout, stderr } = await runFetch([hash, '--chain-id', String(chainId)], answers, config);
    const changed = request(fixture, { chainId, to }).hash;
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toBe(errorLine(SAFE_API_MESSAGES.hashMismatch(hash, changed)));
  });

  it.each([
    ['a value that is no number', { value: faker.lorem.word() }, 'value'],
    ['calldata that is no hex', { data: `0x${faker.string.alpha(5)}` }, 'data'],
    ['an unknown operation', { operation: 2 }, 'operation'],
  ])('refuses a transaction with %s, before printing it', async (_name, overrides, field) => {
    const chainId = fakeChainId();
    const config = { queueService: fakeServiceUrl(), txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, chainId, overrides);
    const { exitCode, stdout, stderr } = await runFetch([fakeHash(), '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(`Invalid ${SAFE_API_MESSAGES.transactionContext}: `);
    expect(stderr).toContain(`→ at ${field}`);
  });

  it('refuses a transaction of a Safe older than 1.3.0, whose hash has no chain id, and names that reason', async () => {
    const chainId = fakeChainId();
    const hash = oldSafeTxHash(fixture);
    const config = { queueService: fakeServiceUrl(), txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, chainId, {}, '1.2.0');
    const { exitCode, stdout, stderr } = await runFetch([hash], answers, config);
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(stderr).toBe(errorLine(SAFE_API_MESSAGES.hashMismatch(hash, request(fixture, { chainId }).hash)));
  });

  it('refuses a Safe version it does not know', async () => {
    const chainId = fakeChainId();
    const { hash } = request(fixture, { chainId });
    const config = { queueService: fakeServiceUrl(), txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, chainId, {}, '1.6.0');
    const { exitCode, stdout, stderr } = await runFetch([hash, '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(`Invalid ${SAFE_API_MESSAGES.safeContext}: ✖ ${SAFE_TX_MESSAGES.safeVersionRange}`);
  });

  it('drops the +L2 suffix of an L2 Safe version, and fills in empty calldata', async () => {
    const chainId = fakeChainId();
    const value = faker.number.bigInt({ min: 1n, max: 10n ** 20n }).toString();
    const { hash } = request(fixture, { chainId, safeVersion: '1.3.0', data: '0x', value });
    const config = { queueService: fakeServiceUrl(), txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, chainId, { data: null, value }, '1.3.0+L2');
    const { exitCode, stdout } = await runFetch([hash, '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(0);
    expect(JSON.parse(stdout)).toMatchObject({ safeVersion: '1.3.0', data: '0x' });
    expect(parseSigningRequest(stdout).hash).toBe(hash);
  });
});

describe('runFetchCommand refusals', () => {
  it('refuses a transaction on another chain than --chain-id', async () => {
    const chainId = fakeChainId();
    const { hash } = request(fixture, { chainId });
    const config = { queueService: fakeServiceUrl() };
    const args = [hash, '--chain-id', String(chainId + 1)];
    const { exitCode, stdout, stderr, urls } = await runFetch(args, transactionAnswers(fixture, chainId), config);
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(stderr).toBe(errorLine(SAFE_API_MESSAGES.chainMismatch(hash, chainId + 1, chainId)));
    expect(urls).toHaveLength(1);
  });

  it('refuses a transaction that is already executed', async () => {
    const chainId = fakeChainId();
    const hash = fakeHash();
    const config = { queueService: fakeServiceUrl(), txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, chainId, { txHash: fakeHash() });
    const { exitCode, stdout, stderr, urls } = await runFetch([hash, '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toBe(errorLine(SAFE_API_MESSAGES.executed(hash)));
    expect(urls).toHaveLength(1);
  });

  it.each([null, '1.4', faker.lorem.word()])('refuses a Safe whose version is %j', async (version) => {
    const chainId = fakeChainId();
    const { hash } = request(fixture, { chainId });
    const config = { queueService: fakeServiceUrl(), txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, chainId, {}, version);
    const { exitCode, stdout, stderr } = await runFetch([hash, '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(`Invalid ${SAFE_API_MESSAGES.safeContext}: ✖ ${SAFE_API_MESSAGES.safeVersionFormat}`);
  });

  it('refuses a transaction answer without the fields it needs', async () => {
    const chainId = fakeChainId();
    const config = { queueService: fakeServiceUrl(), txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, chainId, { nonce: Number(fixture.nonce) });
    const { exitCode, stderr } = await runFetch([fakeHash(), '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(`Invalid ${SAFE_API_MESSAGES.transactionContext}`);
  });
});

describe('runFetchCommand arguments', () => {
  it.each([
    ['no hash', ['--chain-id', '1'], FETCH_MESSAGES.oneHash(FETCH_MESSAGES.usage)],
    ['two hashes', [fakeHash(), fakeHash(), '--chain-id', '1'], FETCH_MESSAGES.oneHash(FETCH_MESSAGES.usage)],
  ])('refuses %s before reading the configuration', async (_name, args, message) => {
    const { exitCode, stdout, stderr } = await runFetch(args, []);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toBe(errorLine(message));
  });

  it.each(['0', '01', '-1', 'eth', '9007199254740992'])('refuses the chain id %s', async (chainId) => {
    const { exitCode, stderr } = await runFetch([fakeHash(), `--chain-id=${chainId}`], []);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('Invalid --chain-id: ✖ must be a chain id');
  });

  it('refuses a hash that is not 32 bytes', async () => {
    const { exitCode, stderr } = await runFetch([fakeHash().slice(0, -2), '--chain-id', '1'], []);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('Invalid safeTxHash');
  });

  it('refuses an unknown option, pointing to the help of safe fetch', async () => {
    const flag = fakeFlag();
    const { exitCode, stderr } = await runFetch([fakeHash(), flag], []);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(ROUTER_MESSAGES.unknownOption(flag, FETCH_PATH)));
  });

  it('refuses --chain-id without a value', async () => {
    const { exitCode, stderr } = await runFetch([fakeHash(), '--chain-id'], []);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(ROUTER_MESSAGES.missingValue('--chain-id', FETCH_PATH)));
  });

  it('reads a chain id starting with a dash as no value, never as a chain id', async () => {
    const { exitCode, stderr } = await runFetch([fakeHash(), '--chain-id', '-1'], []);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(ROUTER_MESSAGES.missingValue('--chain-id', FETCH_PATH)));
  });

  it('refuses a negative chain id given inline', async () => {
    const { exitCode, stderr } = await runFetch([fakeHash(), '--chain-id=-1'], []);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(VALIDATION_MESSAGES.invalid('--chain-id', `✖ ${CONFIG_MESSAGES.chainIdFormat}`)));
  });
});
