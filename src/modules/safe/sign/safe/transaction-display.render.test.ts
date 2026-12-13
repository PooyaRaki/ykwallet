import { fakeAddress } from '#src/testing/faker.ts';
import { stripVTControlCharacters } from 'node:util';
import { expect, describe, test as it } from 'vitest';
import { heading } from '#src/testing/screen-text.ts';
import { char, escaped } from '#src/testing/unicode.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { FakeColorOutput } from '#src/testing/fake-color-output.ts';
import { CODE_POINT as CP } from '#src/testing/testing.constants.ts';
import { painterFor, plainPaint } from '#src/core/terminal/painter.ts';
import { renderTransactionReport } from '#src/modules/safe/sign/safe/transaction-display.ts';

describe('renderTransactionReport', () => {
  it('makes every rendered line printable before painting it', () => {
    const report = {
      lines: [`a${char(CP.ESC)}b`, `  label: x${char(CP.ESC)}[2Jy`],
      warnings: [`c${char(CP.RIGHT_TO_LEFT_OVERRIDE)}d`],
    };
    const title = heading(`${EMOJI.transaction} Safe transaction to sign (check every line)`);
    const plain =
      `${title}│ a${escaped(CP.ESC)}b\n│   label: x${escaped(CP.ESC)}[2Jy\n` +
      `${EMOJI.alert} WARNING: c${escaped(CP.RIGHT_TO_LEFT_OVERRIDE)}d\n`;
    expect(renderTransactionReport(report, plainPaint)).toBe(plain);
    const colored = renderTransactionReport(report, painterFor(new FakeColorOutput()));
    expect(colored).not.toBe(plain);
    expect(stripVTControlCharacters(colored)).toBe(plain);
  });

  it('paints the label and the value of a field apart, keeping the value text whole', () => {
    const value = `${fakeAddress()} (Safe 1.4.1)`;
    const paint = painterFor(new FakeColorOutput());
    const text = renderTransactionReport({ lines: [`  Safe:            ${value}`], warnings: [] }, paint);
    expect(text).toContain(paint(value, 'value'));
    expect(text).toContain(paint('  Safe:            ', 'muted'));
  });
});
