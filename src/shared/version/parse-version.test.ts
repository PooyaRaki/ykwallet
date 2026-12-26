import { fakeVersion } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { formatVersion } from '#src/shared/version/version.ts';
import { VERSION_FORMAT_MESSAGES } from '#src/shared/version/version.messages.ts';
import { parseVersion, parseNodeEngine } from '#src/shared/version/parse-version.ts';

describe('parseVersion', () => {
  it('reads major.minor.patch', () => {
    const version = fakeVersion();
    expect(parseVersion(formatVersion(version))).toStrictEqual(version);
  });

  it.each(['', '26', '26.13', 'v26.13.1', '26.13.1.0'])('rejects %j', (text) => {
    expect(() => parseVersion(text)).toThrow(VERSION_FORMAT_MESSAGES.notVersion(text));
  });
});

describe('parseNodeEngine', () => {
  it('reads the version after >=', () => {
    const version = fakeVersion();
    expect(parseNodeEngine(`>=${formatVersion(version)}`)).toStrictEqual(version);
  });

  it.each(['', '26.13.1', '^26.13.1', '>=26'])('rejects %j', (range) => {
    expect(() => parseNodeEngine(range)).toThrow();
  });
});
