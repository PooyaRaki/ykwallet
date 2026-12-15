// Runs `ykwallet btc send` over a fake card and a fake Esplora server.
import { runBtc } from '#src/testing/btc-run.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { fakePin, fakeReaderName } from '#src/testing/faker.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import type { SendRun, SendRunOptions } from '#src/testing/btc-send-run.types.ts';
import { feeAnswer, utxoAnswer, acceptedBroadcast } from '#src/testing/esplora-answers.ts';

/**
 * Runs `ykwallet btc send` on mainnet: the user picks the card, answers the confirmation, and types the PIN.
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
  const broadcast: FakeHttpAnswer = options.broadcast ?? acceptedBroadcast();
  const http = new FakeHttp([utxoAnswer(options.outputs), feeAnswer(options.estimates), broadcast]);
  const typed = ['y\r', `${options.confirm ?? 'y'}\r`, `${fakePin()}\r`];
  const run = await runBtc(['send', ...args], [[reader], [reader]], typed, { http });
  return { run, card, http };
}
