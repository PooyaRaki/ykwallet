import { describe, expect, test as it } from 'bun:test';
import { extractEcPoint } from './public-key.ts';

function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

describe('extractEcPoint', () => {
  it('extracts the point without a template', () => {
    expect(extractEcPoint(hex('86 03 04 AA BB'))).toEqual(hex('04 AA BB'));
  });

  it('extracts the point inside a 7F49 template', () => {
    expect(extractEcPoint(hex('7F 49 05 86 03 04 AA BB'))).toEqual(hex('04 AA BB'));
  });

  it('throws when there is no point', () => {
    expect(() => extractEcPoint(hex('01 01 AA'))).toThrow('No public key');
  });

  it('throws when the template is empty', () => {
    expect(() => extractEcPoint(hex('7F 49 00'))).toThrow('No public key');
  });

  it('does not search beyond the declared template length', () => {
    expect(() => extractEcPoint(hex('7F 49 02 01 00 86 03 04 AA BB'))).toThrow('No public key');
  });

  it('throws when the template length runs past the buffer', () => {
    expect(() => extractEcPoint(hex('7F 49 20 86 03 04 AA BB'))).toThrow('Truncated');
  });
});
