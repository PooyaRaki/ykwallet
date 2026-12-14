import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { signatureAdded } from '#src/testing/service-answers.ts';
import { PUSH_PATH } from '#src/modules/safe/push/push.constants.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import { runPushCommand } from '#src/modules/safe/push/push.command.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import type { FakeHttpAnswer, RecordedRequest } from '#src/testing/fake-services.types.ts';
import { fakeFlag, fakeHash, fakeApiKey, fakeAddress, fakeServiceUrl, fakeOwnerSignature } from '#src/testing/faker.ts';

/**
 * Runs `ykwallet safe push` against fake services.
 *
 * @param {readonly string[]} args - The arguments after `push`.
 * @param {readonly FakeHttpAnswer[]} answers - The service's answers, in order.
 * @param {Readonly<Record<string, unknown>>} [config] - The configuration file, online unless it sets `mode` (default: online, no service).
 * @param {string} [apiKey] - `YKWALLET_API_KEY`, if set.
 *
 * @returns {Promise<{ exitCode: number; stdout: string; stderr: string; requests: RecordedRequest[] }>} The exit code,
 * the outputs and the requests sent.
 */
async function runPush(
  args: readonly string[],
  answers: readonly FakeHttpAnswer[],
  config?: Readonly<Record<string, unknown>>,
  apiKey?: string,
): Promise<{ exitCode: number; stdout: string; stderr: string; requests: RecordedRequest[] }> {
  const stdout = new FakeOutput();
  const stderr = new FakeOutput();
  const environment = apiKey === undefined ? {} : { YKWALLET_API_KEY: apiKey };
  const { sources } = fakeConfig({ config: { mode: 'online', ...config }, environment });
  const http = new FakeHttp(answers);
  const exitCode = await runPushCommand(args, {
    terminal: new FakeTerminal(false),
    stdout,
    stderr,
    signals: new FakeSignals(),
    config: createConfigModule(sources),
    http: http.fetch,
  });
  return { exitCode, stdout: stdout.text, stderr: stderr.text, requests: http.requests };
}

describe('runPushCommand', () => {
  it('posts the signature to the Queue Service with the API key, and names the owner it is from', async () => {
    const queueService = fakeServiceUrl();
    const apiKey = fakeApiKey();
    const hash = fakeHash();
    const signature = fakeOwnerSignature();
    const owner = fakeAddress();
    const config = { queueService };
    const { exitCode, stdout, stderr, requests } = await runPush(
      [hash, signature.toUpperCase().replace('0X', '0x')],
      [signatureAdded(owner, hash, signature)],
      config,
      apiKey,
    );
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${owner}\n`);
    expect(stderr).toBe(`${EMOJI.success} ${PUSH_MESSAGES.added(owner)}\n`);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.url).toBe(`${queueService}/api/v1/multisig-transactions/${hash}/signatures`);
    expect(requests[0]?.init.method).toBe('POST');
    expect(requests[0]?.init.headers).toMatchObject({ authorization: `Bearer ${apiKey}` });
    expect(requests[0]?.init.body).toBe(JSON.stringify({ signatures: [signature] }));
  });

  it('shows why the service refused the signature', async () => {
    const queueService = fakeServiceUrl();
    const hash = fakeHash();
    const detail = faker.lorem.sentence();
    const answer = { status: 409, body: JSON.stringify({ detail }) };
    const { exitCode, stderr } = await runPush([hash, fakeOwnerSignature()], [answer], { queueService });
    const url = `${queueService}/api/v1/multisig-transactions/${hash}/signatures`;
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(SAFE_API_MESSAGES.refused(url, 409, detail)));
  });

  it('refuses an answer that names no owner', async () => {
    const answer = { status: 201, body: '[]' };
    const { exitCode, stderr } = await runPush([fakeHash(), fakeOwnerSignature()], [answer], {
      queueService: fakeServiceUrl(),
    });
    expect(exitCode).toBe(1);
    expect(stderr).toContain(`Invalid ${SAFE_API_MESSAGES.confirmationsContext}`);
  });
});

describe('runPushCommand without the Queue Service', () => {
  it('refuses to run without a Queue Service', async () => {
    const { exitCode, stderr, requests } = await runPush([fakeHash(), fakeOwnerSignature()], [], {
      txServices: { 1: fakeServiceUrl() },
    });
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(SAFE_API_MESSAGES.noQueueService));
    expect(requests).toStrictEqual([]);
  });

  it('refuses in offline mode, naming the command that goes online', async () => {
    const config = { mode: 'offline', queueService: fakeServiceUrl() };
    const { exitCode, stderr, requests } = await runPush([fakeHash(), fakeOwnerSignature()], [], config);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(SAFE_API_MESSAGES.offline));
    expect(requests).toStrictEqual([]);
  });
});

describe('runPushCommand arguments', () => {
  it.each([
    ['nothing', []],
    ['only a hash', [fakeHash()]],
    ['three arguments', [fakeHash(), fakeOwnerSignature(), fakeOwnerSignature()]],
  ])('refuses %s', async (_name, args) => {
    const { exitCode, stderr, requests } = await runPush(args, []);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(PUSH_MESSAGES.twoArguments(PUSH_MESSAGES.usage)));
    expect(requests).toStrictEqual([]);
  });

  it.each([
    ['v 0', `${fakeOwnerSignature().slice(0, -2)}00`],
    ['v 29', `${fakeOwnerSignature().slice(0, -2)}1d`],
    ['64 bytes', fakeOwnerSignature().slice(0, -2)],
    ['no 0x', fakeOwnerSignature().slice(2)],
  ])('refuses a signature with %s', async (_name, signature) => {
    const { exitCode, stderr } = await runPush([fakeHash(), signature], []);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(`Invalid signature: ✖ ${SAFE_API_MESSAGES.signatureFormat}`));
  });

  it('refuses a hash that is not 32 bytes', async () => {
    const { exitCode, stderr } = await runPush([fakeHash().slice(0, -2), fakeOwnerSignature()], []);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('Invalid safeTxHash');
  });

  it('refuses any option, pointing to the help of safe push', async () => {
    const flag = fakeFlag();
    const { exitCode, stderr } = await runPush([fakeHash(), fakeOwnerSignature(), flag], []);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(ROUTER_MESSAGES.unknownOption(flag, PUSH_PATH)));
  });
});
