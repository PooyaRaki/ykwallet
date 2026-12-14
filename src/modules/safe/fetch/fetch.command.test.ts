import { zeroAddress } from 'viem';
import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { request } from '#src/testing/safe-tx-fixture.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { transactionAnswers } from '#src/testing/service-answers.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { SAFE_TX_MESSAGES } from '#src/modules/safe/tx/tx.messages.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { FETCH_PATH } from '#src/modules/safe/fetch/fetch.constants.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { runFetchCommand } from '#src/modules/safe/fetch/fetch.command.ts';
import { VALIDATION_MESSAGES } from '#src/shared/validation/validation.messages.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import {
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
 * Runs `ykwallet safe fetch` against fake services configured for one chain.
 *
 * @param {readonly string[]} args - The arguments after `fetch`.
 * @param {readonly FakeHttpAnswer[]} answers - The services' answers, in order.
 * @param {Readonly<Record<string, unknown>>} [config] - The configuration file, online unless it sets `mode` (default: online, no service).
 * @param {string} [apiKey] - `YKWALLET_API_KEY`, if set.
 *
 * @returns {Promise<{ exitCode: number; stdout: string; stderr: string; urls: string[] }>} The exit code, the
 * outputs and the URLs requested.
 */
async function runFetch(
  args: readonly string[],
  answers: readonly FakeHttpAnswer[],
  config?: Readonly<Record<string, unknown>>,
  apiKey?: string,
): Promise<{ exitCode: number; stdout: string; stderr: string; urls: string[] }> {
  const stdout = new FakeOutput();
  const stderr = new FakeOutput();
  const environment = apiKey === undefined ? {} : { YKWALLET_API_KEY: apiKey };
  const { sources } = fakeConfig({ config: { mode: 'online', ...config }, environment });
  const http = new FakeHttp(answers);
  const exitCode = await runFetchCommand(args, {
    terminal: new FakeTerminal(false),
    stdout,
    stderr,
    signals: new FakeSignals(),
    config: createConfigModule(sources),
    http: http.fetch,
  });
  return { exitCode, stdout: stdout.text, stderr: stderr.text, urls: http.requests.map(({ url }) => url) };
}

describe('runFetchCommand', () => {
  it('prints the pending transaction as JSON that ykwallet safe sign accepts, with the hash asked for', async () => {
    const chainId = fakeChainId();
    const service = fakeServiceUrl();
    const { hash } = request(fixture, { chainId });
    const config = { txServices: { [chainId]: service } };
    const { exitCode, stdout, stderr, urls } = await runFetch(
      [hash, '--chain-id', String(chainId)],
      transactionAnswers(fixture),
      config,
      fakeApiKey(),
    );
    expect(stderr).toBe('');
    expect(exitCode).toBe(0);
    expect(urls).toStrictEqual([
      `${service}/api/v2/multisig-transactions/${hash}/`,
      `${service}/api/v1/safes/${fixture.safeAddress}/`,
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
    const config = { txServices: { [chainId]: fakeServiceUrl() } };
    const to = fakeAddress();
    const answers = transactionAnswers(fixture, { to });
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
    const config = { txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, overrides);
    const { exitCode, stdout, stderr } = await runFetch([fakeHash(), '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(`Invalid ${SAFE_API_MESSAGES.transactionContext}: `);
    expect(stderr).toContain(`→ at ${field}`);
  });

  it('refuses a Safe older than 1.3.0, whose hash this tool cannot compute', async () => {
    const chainId = fakeChainId();
    const config = { txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, {}, '1.2.0');
    const { exitCode, stdout, stderr } = await runFetch([fakeHash(), '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(SAFE_TX_MESSAGES.safeVersionRange);
  });

  it('drops the +L2 suffix of an L2 Safe version, and fills in empty calldata', async () => {
    const chainId = fakeChainId();
    const value = faker.number.bigInt({ min: 1n, max: 10n ** 20n }).toString();
    const { hash } = request(fixture, { chainId, safeVersion: '1.3.0', data: '0x', value });
    const config = { txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, { data: null, value }, '1.3.0+L2');
    const { exitCode, stdout } = await runFetch([hash, '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(0);
    expect(JSON.parse(stdout)).toMatchObject({ safeVersion: '1.3.0', data: '0x' });
    expect(parseSigningRequest(stdout).hash).toBe(hash);
  });
});

describe('runFetchCommand refusals', () => {
  it('refuses a transaction that is already executed', async () => {
    const chainId = fakeChainId();
    const hash = fakeHash();
    const config = { txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, { isExecuted: true });
    const { exitCode, stdout, stderr, urls } = await runFetch([hash, '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toBe(errorLine(SAFE_API_MESSAGES.executed(hash)));
    expect(urls).toHaveLength(1);
  });

  it('refuses in offline mode, naming the command that goes online', async () => {
    const chainId = fakeChainId();
    const config = { mode: 'offline', txServices: { [chainId]: fakeServiceUrl() } };
    const { exitCode, stderr, urls } = await runFetch([fakeHash(), '--chain-id', String(chainId)], [], config);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(SAFE_API_MESSAGES.offline));
    expect(urls).toStrictEqual([]);
  });

  it('refuses a chain without a Transaction Service', async () => {
    const chainId = fakeChainId();
    const config = { txServices: { [chainId + 1]: fakeServiceUrl() } };
    const { exitCode, stderr, urls } = await runFetch([fakeHash(), '--chain-id', String(chainId)], [], config);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(SAFE_API_MESSAGES.noTxService(chainId)));
    expect(urls).toStrictEqual([]);
  });

  it.each([null, '1.4', faker.lorem.word()])('refuses a Safe whose version is %j', async (version) => {
    const chainId = fakeChainId();
    const config = { txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, {}, version);
    const { exitCode, stdout, stderr } = await runFetch([fakeHash(), '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(`Invalid ${SAFE_API_MESSAGES.safeContext}: ✖ ${SAFE_API_MESSAGES.safeVersionFormat}`);
  });

  it('refuses a transaction answer without the fields it needs', async () => {
    const chainId = fakeChainId();
    const config = { txServices: { [chainId]: fakeServiceUrl() } };
    const answers = transactionAnswers(fixture, { nonce: Number(fixture.nonce) });
    const { exitCode, stderr } = await runFetch([fakeHash(), '--chain-id', String(chainId)], answers, config);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(`Invalid ${SAFE_API_MESSAGES.transactionContext}`);
  });
});

describe('runFetchCommand arguments', () => {
  it.each([
    ['no hash', ['--chain-id', '1'], FETCH_MESSAGES.oneHash(FETCH_MESSAGES.usage)],
    ['two hashes', [fakeHash(), fakeHash(), '--chain-id', '1'], FETCH_MESSAGES.oneHash(FETCH_MESSAGES.usage)],
    ['no chain id', [fakeHash()], FETCH_MESSAGES.noChainId(FETCH_MESSAGES.usage)],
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
