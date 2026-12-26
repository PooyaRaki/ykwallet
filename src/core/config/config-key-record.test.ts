import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeConfigKeyRecord } from '#src/testing/faker.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { decodeConfigKeyRecord, encodeConfigKeyRecord } from '#src/core/config/config-key-record.ts';

/** The configuration file the errors name. */
const path = faker.system.filePath();

describe('config key record', () => {
  it('splits the 64 bytes into the key, then the digest', () => {
    const bytes = fakeConfigKeyRecord();
    const record = decodeConfigKeyRecord(bytes, path);
    expect(record.key).toStrictEqual(bytes.subarray(0, 32));
    expect(record.digest).toStrictEqual(bytes.subarray(32));
  });

  it('copies, so zeroing the card bytes leaves the record', () => {
    const bytes = fakeConfigKeyRecord();
    const copy = Buffer.from(bytes);
    const record = decodeConfigKeyRecord(bytes, path);
    bytes.fill(0);
    expect(encodeConfigKeyRecord(record)).toStrictEqual(copy);
  });

  it('encodes back to the same bytes', () => {
    const bytes = fakeConfigKeyRecord();
    expect(encodeConfigKeyRecord(decodeConfigKeyRecord(bytes, path))).toStrictEqual(bytes);
  });

  it.each([0, 63, 65])('refuses %i bytes as no key for this configuration', (length) => {
    expect(() => decodeConfigKeyRecord(Buffer.alloc(length), path)).toThrow(CONFIG_MESSAGES.noConfigKeyOnCard(path));
  });
});
