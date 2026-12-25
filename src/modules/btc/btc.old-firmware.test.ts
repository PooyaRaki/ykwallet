import { runBtc } from '#src/testing/btc-run.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { fakeReaderName } from '#src/testing/faker.ts';
import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { fakeP2wpkhAddress } from '#src/testing/faker-bitcoin.ts';

describe('ykwallet btc with firmware older than 5.7', () => {
  it.each<{ words: readonly [keyof BtcModule, ...string[]] }>([
    { words: ['address'] },
    { words: ['balance'] },
    { words: ['send', fakeP2wpkhAddress('mainnet'), 'max'] },
  ])('refuses the card, offering no override ($words.0)', async ({ words }) => {
    const card = fakeCard({ firmware: '05 06 09' });
    const run = await runBtc(words, [[new FakeReader(fakeReaderName(), { card })]], ['y\r']);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(CARD_MESSAGES.oldFirmware('5.6.9', '5.7.0'));
    expect(run.stderr).not.toContain(CARD_MESSAGES.oldFirmwareOverrideHint);
    expect(card.verifiedPins).toStrictEqual([]);
  });
});
