import { faker } from '@faker-js/faker';
import { Transaction } from '@scure/btc-signer';
import { fakePin } from '#src/testing/faker.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { runSend } from '#src/testing/btc-send-run.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { formatBtc } from '#src/modules/btc/tx/amount.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { BTC_API_MESSAGES } from '#src/modules/btc/api/api.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { MAX_ESTIMATED_FEE_RATE } from '#src/modules/btc/send/send.constants.ts';
import { fakeSats, fakeTxid, fakeFeeRate, fakeP2wpkhAddress, fakeUnspentOutput } from '#src/testing/faker-bitcoin.ts';

/**
 * The arguments of a small payment to a random mainnet address.
 *
 * @returns {string[]} The address and the amount.
 */
function smallPayment(): string[] {
  return [fakeP2wpkhAddress('mainnet'), formatBtc(fakeSats(1000n, 5000n))];
}

/** A server's answers for a small payment: one output and an estimate. */
const SERVER = { outputs: [fakeUnspentOutput()], estimates: { 3: 2 } };

describe('runBtcSendCommand refusals', () => {
  it.each(['n', ''])('does nothing on No, the default (%j)', async (confirm) => {
    const { run, card, http } = await runSend(smallPayment(), { ...SERVER, confirm });
    expect({ exitCode: run.exitCode, stdout: run.stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(run.stderr).toContain(BTC_SEND_MESSAGES.aborted);
    expect(run.stderr).not.toContain(BTC_SEND_MESSAGES.signetWarning);
    expect(card.verifiedPins).toHaveLength(1);
    expect(card.headers).not.toContain('00880000');
    expect(http.requests.map((request) => request.init.method)).toStrictEqual(['GET', 'GET', 'GET']);
  });

  it('refuses a destination of the other network before any request', async () => {
    const args = [fakeP2wpkhAddress('signet'), formatBtc(fakeSats())];
    const { run, http } = await runSend(args, SERVER);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(BTC_TX_MESSAGES.wrongNetwork('mainnet'));
    expect(http.requests).toStrictEqual([]);
    expect(run.stderr).not.toContain(BTC_SEND_MESSAGES.confirmTitle);
  });

  it('stops when the broadcast answers another txid', async () => {
    const broadcast = { status: 200, body: fakeTxid() };
    const { run, broadcast: posted } = await runSend(smallPayment(), { ...SERVER, broadcast });
    const ours = Transaction.fromRaw(Buffer.from(posted ?? '', 'hex')).id;
    expect({ exitCode: run.exitCode, stdout: run.stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(run.stderr).toContain(BTC_API_MESSAGES.txidMismatch(ours, broadcast.body));
  });
});

/**
 * A server that lists the outputs with less value than they have.
 *
 * @param {readonly UnspentOutput[]} outputs - The true outputs.
 *
 * @returns {UnspentOutput[]} The same outputs, each one satoshi short.
 */
function understated(outputs: readonly UnspentOutput[]): UnspentOutput[] {
  return outputs.map((output) => ({ ...output, value: output.value - 1n }));
}

describe('runBtcSendCommand with server answers that do not add up', () => {
  it('refuses an output listed with another value before showing the payment', async () => {
    const outputs = [fakeUnspentOutput(), fakeUnspentOutput()];
    const { run, card, broadcast } = await runSend([fakeP2wpkhAddress('mainnet'), 'max'], {
      ...SERVER,
      outputs,
      listed: understated,
    });
    expect({ exitCode: run.exitCode, stdout: run.stdout, broadcast }).toStrictEqual({
      exitCode: 1,
      stdout: '',
      broadcast: undefined,
    });
    expect(run.stderr).toContain('does not match the transaction that made it');
    expect(run.stderr).not.toContain(BTC_SEND_MESSAGES.confirmTitle);
    expect(card.verifiedPins).toHaveLength(1);
  });

  it('refuses an output listed twice before showing the payment', async () => {
    const { run, card } = await runSend([fakeP2wpkhAddress('mainnet'), 'max'], {
      ...SERVER,
      listed: (outputs: readonly UnspentOutput[]) => [...outputs, ...outputs],
    });
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(BTC_API_MESSAGES.duplicateOutput);
    expect(run.stderr).not.toContain(BTC_SEND_MESSAGES.confirmTitle);
    expect(card.verifiedPins).toHaveLength(1);
  });

  it('refuses an implausible estimate, naming --fee-rate', async () => {
    const estimate = faker.number.int({ min: MAX_ESTIMATED_FEE_RATE + 1, max: 100_000 });
    const { run, card } = await runSend(smallPayment(), { ...SERVER, estimates: { 1: estimate, 3: estimate } });
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(BTC_SEND_MESSAGES.estimateTooHigh(String(estimate), String(MAX_ESTIMATED_FEE_RATE)));
    expect(card.verifiedPins).toHaveLength(1);
  });

  it('refuses a wrong value of the output it checks second', async () => {
    const { run, card } = await runSend([fakeP2wpkhAddress('mainnet'), 'max'], {
      ...SERVER,
      outputs: [
        fakeUnspentOutput({ vout: 0, value: fakeSats(2_000_000n, 3_000_000n) }),
        fakeUnspentOutput({ vout: 1, value: fakeSats(100_000n, 1_000_000n) }),
      ],
      oneTransaction: true,
      listed: ([first, ...rest]: readonly UnspentOutput[]) =>
        first === undefined ? [] : [first, ...understated(rest)],
    });
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain('does not match the transaction that made it');
    expect(run.stderr).not.toContain(BTC_SEND_MESSAGES.confirmTitle);
    expect(card.verifiedPins).toHaveLength(1);
  });
});

describe('runBtcSendCommand with a high fee estimate', () => {
  const outputs = [fakeUnspentOutput({ value: fakeSats(5_000_000n, 10_000_000n) })];

  it('goes on at the rate typed with --fee-rate', async () => {
    const estimate = faker.number.int({ min: MAX_ESTIMATED_FEE_RATE + 1, max: 100_000 });
    const rate = fakeFeeRate();
    const { run } = await runSend([...smallPayment(), '--fee-rate', String(rate)], {
      outputs,
      estimates: { 3: estimate },
    });
    expect(run.exitCode).toBe(0);
    expect(run.stderr).toContain(`(${rate}.0 sat/vB)`);
  });

  it('accepts an estimate at the limit', async () => {
    const { run } = await runSend(smallPayment(), { outputs, estimates: { 3: MAX_ESTIMATED_FEE_RATE } });
    expect(run.exitCode).toBe(0);
  });
});

/** Answers to the broadcast that do not say whether the server has the payment. */
const UNCLEAR_ANSWERS: readonly { readonly name: string; readonly answer: FakeHttpAnswer }[] = [
  { name: 'the connection fails', answer: { error: new Error(faker.lorem.sentence()) } },
  {
    name: 'the answer breaks off',
    answer: { status: 200, body: faker.lorem.word(), bodyError: new Error(faker.lorem.sentence()) },
  },
  { name: 'the server answers with another id', answer: { status: 200, body: fakeTxid() } },
];

describe('runBtcSendCommand when the broadcast fails', () => {
  it.each([400, 499])('gives the reason of a refusal (HTTP %d)', async (status) => {
    const reason = faker.lorem.sentence();
    const { run, broadcast } = await runSend(smallPayment(), { ...SERVER, broadcast: { status, body: reason } });
    const { id } = Transaction.fromRaw(Buffer.from(broadcast ?? '', 'hex'));
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(`answered HTTP ${status}: ${reason}`);
    expect(run.stderr).toContain(BTC_SEND_MESSAGES.broadcastRefused('', id).split('. ').at(-1));
    expect(run.stderr).not.toContain(BTC_SEND_MESSAGES.maybeSent(id));
  });

  it.each(UNCLEAR_ANSWERS)('says the payment may still go through when $name', async ({ answer }) => {
    const { run, broadcast } = await runSend(smallPayment(), { ...SERVER, broadcast: answer });
    const { id } = Transaction.fromRaw(Buffer.from(broadcast ?? '', 'hex'));
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(BTC_SEND_MESSAGES.maybeSent(id));
  });

  it.each([399, 500])('says the payment may still go through on HTTP %d', async (status) => {
    const { run, broadcast } = await runSend(smallPayment(), {
      ...SERVER,
      broadcast: { status, body: faker.lorem.sentence() },
    });
    const { id } = Transaction.fromRaw(Buffer.from(broadcast ?? '', 'hex'));
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(BTC_SEND_MESSAGES.maybeSent(id));
  });
});

describe('runBtcSendCommand PINs', () => {
  it('asks again after a wrong second PIN, and broadcasts nothing before a right one', async () => {
    const card = fakeCard({ acceptedPins: 1, wrongPins: 1 });
    const { run, http } = await runSend(smallPayment(), { ...SERVER, card, signingPins: [fakePin(), fakePin()] });
    expect(run.exitCode).toBe(0);
    expect(run.stderr.split(YUBIKEY_MESSAGES.wrongPin)).toHaveLength(2);
    expect(run.stderr.indexOf(YUBIKEY_MESSAGES.wrongPin)).toBeGreaterThan(
      run.stderr.indexOf(BTC_SEND_MESSAGES.confirmQuestion),
    );
    expect(http.requests.filter(({ init }) => init.method === 'POST')).toHaveLength(1);
  });

  it('signs and broadcasts nothing once the second PIN is blocked', async () => {
    const card = fakeCard({ acceptedPins: 1, wrongPins: 3 });
    const signingPins = [fakePin(), fakePin(), 'yes', fakePin()];
    const { run, broadcast } = await runSend(smallPayment(), { ...SERVER, card, signingPins });
    expect({ exitCode: run.exitCode, stdout: run.stdout, broadcast }).toStrictEqual({
      exitCode: 1,
      stdout: '',
      broadcast: undefined,
    });
    expect(run.stderr).toEndWith(errorLine(CARD_MESSAGES.pinBlocked));
    expect(card.headers).not.toContain('00880000');
  });
});

describe('runBtcSendCommand interrupted while it broadcasts', () => {
  it('has already shown the transaction id', async () => {
    const [signals, terminal] = [new FakeSignals(), new FakeTerminal()];
    let screenAtInterrupt = '';
    const { broadcast } = await runSend(smallPayment(), {
      ...SERVER,
      signals,
      terminal,
      broadcast: {
        respond: () => {
          signals.raise('SIGINT');
          screenAtInterrupt = terminal.screen.text;
          return { status: 200, body: fakeTxid() };
        },
      },
    });
    const { id } = Transaction.fromRaw(Buffer.from(broadcast ?? '', 'hex'));
    expect(signals.exitCodes).toStrictEqual([130]);
    expect(screenAtInterrupt).toContain(BTC_SEND_MESSAGES.sending(id));
  });
});

describe('runBtcSendCommand arguments', () => {
  it.each(['0', '0.5', 'fast', '1e3'])('refuses --fee-rate %s', async (rate) => {
    const { run, http } = await runSend([...smallPayment(), '--fee-rate', rate], SERVER);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(BTC_SEND_MESSAGES.feeRateFormat);
    expect(http.requests).toStrictEqual([]);
  });

  it('refuses a third positional', async () => {
    const { run } = await runSend([...smallPayment(), faker.lorem.word()], SERVER);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(BTC_SEND_MESSAGES.twoArguments(BTC_SEND_MESSAGES.usage));
  });

  it.each(['0', 'all', '0.000000001'])('refuses the amount %s', async (amount) => {
    const { run } = await runSend([fakeP2wpkhAddress('mainnet'), amount], SERVER);
    expect(run.exitCode).toBe(1);
    expect(run.contexts).toStrictEqual([]);
  });

  it('accepts a fractional --fee-rate', async () => {
    const rate = faker.number.float({ min: 1, max: 10, fractionDigits: 1 });
    const { run } = await runSend([...smallPayment(), '--fee-rate', String(rate)], {
      outputs: [fakeUnspentOutput({ value: fakeSats(1_000_000n, 2_000_000n) })],
      estimates: { 3: fakeFeeRate() },
    });
    expect(run.exitCode).toBe(0);
  });
});

describe('runBtcSendCommand with a mistyped recipient', () => {
  it('refuses it before any card or request', async () => {
    const { http, run } = await runSend([fakeP2wpkhAddress('mainnet').slice(0, -1), 'max'], {
      outputs: [],
      estimates: {},
    });
    expect({ exitCode: run.exitCode, stderr: run.stderr }).toStrictEqual({
      exitCode: 1,
      stderr: errorLine(BTC_TX_MESSAGES.invalidAddress),
    });
    expect(run.contexts).toStrictEqual([]);
    expect(http.requests).toStrictEqual([]);
  });
});
