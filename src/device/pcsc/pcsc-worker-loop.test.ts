import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { PcscEngine } from '#src/device/pcsc/pcsc-engine.ts';
import { FakePcscNative } from '#src/testing/fake-pcsc-native.ts';
import { fakeBytes, fakeReaderName } from '#src/testing/faker.ts';
import { runWorkerLoop } from '#src/device/pcsc/pcsc-worker-loop.ts';
import { FakeWorkerChannel } from '#src/testing/fake-worker-channel.ts';
import { POLL_INTERVAL_MS, SCARD_STATE_PRESENT, SCARD_SHARE_EXCLUSIVE } from '#src/device/pcsc/pcsc.constants.ts';

describe('runWorkerLoop', () => {
  it('announces the readers, then sleeps the poll interval', () => {
    const native = new FakePcscNative();
    const reader = fakeReaderName();
    native.plugReader(reader, true);
    const channel = new FakeWorkerChannel([[]]);
    runWorkerLoop(PcscEngine.open(native), channel);
    expect(channel.sent.map((sent) => sent.message)).toEqual([
      { type: 'reader', name: reader },
      { type: 'status', reader, state: SCARD_STATE_PRESENT },
    ]);
    expect(channel.sleeps).toEqual([POLL_INTERVAL_MS]);
  });

  it('answers the queued requests, moving the response buffer of a transmit', () => {
    const native = new FakePcscNative();
    const reader = fakeReaderName();
    native.plugReader(reader, true);
    native.reply = fakeBytes(faker.number.int({ min: 2, max: 32 }));
    const command = Uint8Array.from(fakeBytes(8)).buffer;
    const channel = new FakeWorkerChannel([
      [],
      [
        { type: 'connect', id: 1, reader, shareMode: SCARD_SHARE_EXCLUSIVE },
        { type: 'transmit', id: 2, reader, command, responseLength: 4096 },
      ],
    ]);
    runWorkerLoop(PcscEngine.open(native), channel);
    const transmitted = channel.sent.find((sent) => sent.message.type === 'transmitted');
    expect(transmitted?.message.type === 'transmitted' && transmitted.transfer).toEqual([
      transmitted?.message.type === 'transmitted' && transmitted.message.response,
    ]);
    expect(channel.sent.map((sent) => sent.message.type)).toContain('connected');
  });

  it('skips a malformed request', () => {
    const native = new FakePcscNative();
    const channel = new FakeWorkerChannel([[{ type: faker.lorem.word() }, { type: 'connect', id: 0 }]]);
    runWorkerLoop(PcscEngine.open(native), channel);
    expect(channel.sent).toEqual([]);
    expect(native.connects).toEqual([]);
  });

  it('stops at shutdown without polling again', () => {
    const native = new FakePcscNative();
    const reader = fakeReaderName();
    native.plugReader(reader, true);
    const channel = new FakeWorkerChannel([[{ type: 'shutdown' }]]);
    runWorkerLoop(PcscEngine.open(native), channel);
    expect(channel.sent).toEqual([]);
    expect(channel.sleeps).toEqual([]);
    expect(native.released).toEqual([native.context]);
  });
});
