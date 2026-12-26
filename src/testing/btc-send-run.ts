// Runs `ykwallet btc send` over a fake card and a fake Esplora server.
import { runBtc } from '#src/testing/btc-run.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { fundOutput, fundTogether } from '#src/testing/faker-bitcoin.ts';
import { fakePin, fakeWord, fakeReaderName } from '#src/testing/faker.ts';
import type { SendRun, FundedOutput, SendRunOptions } from '#src/testing/btc-send-run.types.ts';
import { feeAnswer, utxoAnswer, fundingAnswers, acceptedBroadcast } from '#src/testing/esplora-answers.ts';

/**
 * A fake Esplora server that answers one payment: the outputs, the estimates, a transaction for each confirmed output,
 * then the broadcast.
 *
 * @param {readonly FundedOutput[]} funded - The true outputs and their transactions.
 * @param {SendRunOptions} options - The estimates, the broadcast answer, and what a lying server lists.
 *
 * @returns {FakeHttp} The server.
 */
function fakeServer(funded: readonly FundedOutput[], options: SendRunOptions): FakeHttp {
  const outputs = funded.map(({ output }) => output);
  return new FakeHttp([
    utxoAnswer(options.listed?.(outputs) ?? outputs),
    feeAnswer(options.estimates),
    ...fundingAnswers(funded.filter(({ output }) => output.confirmed)),
    options.broadcast ?? acceptedBroadcast(),
  ]);
}

/**
 * Runs `ykwallet btc send` on mainnet: the user picks the card, types the PIN, answers the confirmation, and types the
 * PIN again.
 *
 * @param {readonly string[]} args - The arguments after `btc send`.
 * @param {SendRunOptions} options - The outputs and estimates the server gives, the confirmation answer, the card,
 * and the broadcast answer (the txid of what was posted by default).
 *
 * @returns {Promise<SendRun>} The run, the card and the fake network.
 */
export async function runSend(args: readonly string[], options: SendRunOptions): Promise<SendRun> {
  const card: FakeCard = options.card ?? fakeCard();
  const reader = new FakeReader(fakeReaderName(), { card });
  // Discovery and the session until the review use the first reader, the signing session the last one.
  const last =
    options.pulledOutAfterBroadcast === true
      ? new FakeReader(reader.name, { card, disconnectError: new Error(fakeWord()) })
      : reader;
  const funded =
    options.oneTransaction === true
      ? fundTogether(options.outputs, card.bitcoinPublicKey)
      : options.outputs.map((output) => fundOutput(output, card.bitcoinPublicKey));
  const http = fakeServer(funded, options);
  const { signals = new FakeSignals(), terminal = new FakeTerminal() } = options;
  const typed = [
    'y\r',
    `${fakePin()}\r`,
    `${options.confirm ?? 'y'}\r`,
    ...(options.signingPins ?? [fakePin()]).map((pin) => `${pin}\r`),
  ];
  const run = await runBtc(['send', ...args], [[reader], [reader], [last]], typed, { http, signals, terminal });
  const posted = http.requests.find(({ init }) => init.method === 'POST');
  return { run, card, http, outputs: funded.map(({ output }) => output), broadcast: posted?.init.body };
}
