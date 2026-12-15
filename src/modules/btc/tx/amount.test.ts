import { expect, describe, test as it } from 'vitest';
import { fakeSats } from '#src/testing/faker-bitcoin.ts';
import { MAX_SATS } from '#src/modules/btc/tx/tx.constants.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { formatBtc, parseBtcAmount } from '#src/modules/btc/tx/amount.ts';

describe('parseBtcAmount', () => {
  it('parses 0.015 to 1500000n', () => {
    expect(parseBtcAmount('0.015')).toBe(1_500_000n);
  });

  it('refuses 9 decimals', () => {
    expect(() => parseBtcAmount('0.000000001')).toThrow(BTC_TX_MESSAGES.amountFormat);
  });

  it.each(['1e3', ' 1', '1.', '.5', '1,5', ''])('refuses %j as no amount', (text) => {
    expect(() => parseBtcAmount(text)).toThrow(BTC_TX_MESSAGES.amountFormat);
  });

  it.each(['0', '-1', '0.00000000'])('refuses %j as not positive', (text) => {
    expect(() => parseBtcAmount(text)).toThrow(BTC_TX_MESSAGES.amountNotPositive);
  });

  it('refuses 21000000.00000001 and accepts 21000000', () => {
    expect(() => parseBtcAmount('21000000.00000001')).toThrow(BTC_TX_MESSAGES.amountTooLarge);
    expect(parseBtcAmount('21000000')).toBe(MAX_SATS);
  });
});

describe('formatBtc', () => {
  it('always writes 8 decimals', () => {
    expect(formatBtc(1n)).toBe('0.00000001');
    expect(formatBtc(100_000_000n)).toBe('1.00000000');
    expect(formatBtc(0n)).toBe('0.00000000');
  });

  it('round-trips faker sats through formatBtc', () => {
    const sats = fakeSats(1n, MAX_SATS);
    expect(parseBtcAmount(formatBtc(sats))).toBe(sats);
  });
});
