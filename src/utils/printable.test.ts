import { describe, expect, test as it } from 'bun:test';
import { toPrintable } from './printable.ts';
import { CODE_POINT as CP, char, escaped } from '../testing/unicode.ts';

describe('toPrintable', () => {
  it('keeps printable ASCII and printable Unicode unchanged', () => {
    const readerName = 'Yubico YubiKey OTP+FIDO+CCID 0 [0x1234] (a-b_c)';
    expect(toPrintable(readerName)).toBe(readerName);
    const message = 'PIN must be 6\u2013127 bytes \u2026 \u00e9';
    expect(toPrintable(message)).toBe(message);
  });

  it.each([
    ['ESC', CP.ESC],
    ['CR', CP.CR],
    ['LF', CP.LF],
    ['TAB', CP.TAB],
    ['BEL', CP.BEL],
    ['DEL', CP.DEL],
    ['C1 CSI', CP.CSI],
    ['a right-to-left override', CP.RIGHT_TO_LEFT_OVERRIDE],
    ['a zero-width space', CP.ZERO_WIDTH_SPACE],
    ['a line separator', CP.LINE_SEPARATOR],
    ['a paragraph separator', CP.PARAGRAPH_SEPARATOR],
    ['a no-break space', CP.NBSP],
    ['a lone surrogate', CP.LONE_SURROGATE],
    ['a private-use character', CP.PRIVATE_USE],
    ['an unassigned code point', CP.UNASSIGNED],
  ])('escapes %s', (_name, codePoint) => {
    expect(toPrintable(`a${char(codePoint)}[2Jb`)).toBe(`a${escaped(codePoint)}[2Jb`);
  });

  it('escapes every unprintable character of a string', () => {
    expect(toPrintable(`${char(CP.ESC)}x${char(CP.CR)}${char(CP.RIGHT_TO_LEFT_OVERRIDE)}`)).toBe(
      `${escaped(CP.ESC)}x${escaped(CP.CR)}${escaped(CP.RIGHT_TO_LEFT_OVERRIDE)}`,
    );
  });
});
