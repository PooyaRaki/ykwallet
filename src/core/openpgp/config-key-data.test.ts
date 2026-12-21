import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { answering } from '#src/testing/fake-transmits.ts';
import { fakeConfigKeyRecord } from '#src/testing/faker.ts';
import { readConfigKeyRecord, writeConfigKeyRecord } from '#src/core/openpgp/config-key-data.ts';

describe('readConfigKeyRecord', () => {
  it('reads private-use DO 0103 with GET DATA', async () => {
    const record = fakeConfigKeyRecord();
    const { transmit, copies } = answering(`${record.toString('hex')} 90 00`);
    expect(await readConfigKeyRecord(transmit)).toStrictEqual(record);
    expect(copies[0]).toStrictEqual(hexBytes('00 CA 01 03 00'));
  });

  it('names DO 0103 when the card refuses the read', async () => {
    const { transmit } = answering('69 82');
    await expect(readConfigKeyRecord(transmit)).rejects.toThrow('GET DATA 0103');
  });
});

describe('writeConfigKeyRecord', () => {
  it('writes private-use DO 0103 with PUT DATA', async () => {
    const record = fakeConfigKeyRecord();
    const { transmit, copies } = answering('90 00');
    await writeConfigKeyRecord(transmit, record);
    expect(copies[0]).toStrictEqual(Buffer.concat([hexBytes('00 DA 01 03'), Buffer.from([record.length]), record]));
  });

  it('names DO 0103 when the card refuses the write', async () => {
    const { transmit } = answering('69 82');
    await expect(writeConfigKeyRecord(transmit, fakeConfigKeyRecord())).rejects.toThrow('PUT DATA 0103');
  });
});
