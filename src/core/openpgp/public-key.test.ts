import { faker } from '@faker-js/faker';
import { fakeBytes } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { extractEcPoint } from '#src/core/openpgp/public-key.ts';

describe('extractEcPoint', () => {
  const point = Buffer.concat([hexBytes('04'), fakeBytes(faker.number.int({ min: 1, max: 64 }))]);
  const pointDo = Buffer.concat([hexBytes('86'), Buffer.from([point.length]), point]);

  it('extracts the point without a template', () => {
    expect(extractEcPoint(pointDo)).toStrictEqual(point);
  });

  it('extracts the point inside a 7F49 template', () => {
    expect(extractEcPoint(Buffer.concat([hexBytes('7F 49'), Buffer.from([pointDo.length]), pointDo]))).toStrictEqual(
      point,
    );
  });

  it('throws when there is no point', () => {
    expect(() => extractEcPoint(Buffer.concat([hexBytes('01 01'), fakeBytes(1)]))).toThrow('No public key');
  });

  it('throws when the template is empty', () => {
    expect(() => extractEcPoint(hexBytes('7F 49 00'))).toThrow('No public key');
  });

  it('does not search beyond the declared template length', () => {
    const template = Buffer.concat([hexBytes('7F 49 02 01 00'), pointDo]);
    expect(() => extractEcPoint(template)).toThrow('No public key');
  });

  it('throws when the template length runs past the buffer', () => {
    const template = Buffer.concat([hexBytes('7F 49'), Buffer.from([pointDo.length + 1]), pointDo]);
    expect(() => extractEcPoint(template)).toThrow('Truncated');
  });
});
