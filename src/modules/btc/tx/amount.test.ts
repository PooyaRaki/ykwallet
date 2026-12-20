import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeSats } from '#src/testing/faker-bitcoin.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { formatBtc, parseBtcAmount } from '#src/modules/btc/tx/amount.ts';
import { MAX_SATS, BTC_DECIMALS, SATS_PER_BTC } from '#src/modules/btc/tx/tx.constants.ts';

describe('parseBtcAmount', () => {
  it('parses BTC with up to 8 decimals to exact satoshis', () => {
    const whole = faker.number.int({ min: 0, max: 20_999_999 });
    const leading = faker.string.numeric({ length: { min: 0, max: BTC_DECIMALS - 1 }, allowLeadingZeros: true });
    const decimals = `${leading}${faker.string.numeric({ length: 1, exclude: ['0'] })}`;
    const sats = BigInt(whole) * SATS_PER_BTC + BigInt(decimals.padEnd(BTC_DECIMALS, '0'));
    expect(parseBtcAmount(`${whole}.${decimals}`)).toBe(sats);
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
    const whole = faker.number.int({ min: 1, max: 21_000_000 });
    expect(formatBtc(BigInt(whole) * SATS_PER_BTC)).toBe(`${whole}.00000000`);
    expect(formatBtc(0n)).toBe('0.00000000');
  });

  it('round-trips faker sats through formatBtc', () => {
    const sats = fakeSats(1n, MAX_SATS);
    expect(parseBtcAmount(formatBtc(sats))).toBe(sats);
  });
});
