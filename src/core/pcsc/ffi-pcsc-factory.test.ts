import { faker } from '@faker-js/faker';
import { fakeReaderName } from '#src/testing/faker.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { FakeWorkerHandle } from '#src/testing/fake-worker-handle.ts';
import { pcscWorkerUrl, createWorkerPort } from '#src/core/pcsc/ffi-pcsc-factory.ts';

/**
 * A fresh wake flag, as the factory shares it with the worker.
 *
 * @returns {Int32Array} One 32-bit slot over a `SharedArrayBuffer`, set to 0.
 */
function wakeFlag(): Int32Array {
  return new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
}

describe('pcscWorkerUrl', () => {
  it.each(['ts', 'js'])('points next to the module, with its .%s extension', (extension) => {
    const folder = faker.system.directoryPath();
    const url = pcscWorkerUrl(`file://${folder}/${faker.system.fileName({ extensionCount: 0 })}.${extension}`);
    expect(url.pathname).toBe(`${folder}/pcsc-worker.${extension}`);
  });
});

describe('createWorkerPort', () => {
  it('notifies the worker with every request', () => {
    const worker = new FakeWorkerHandle();
    const wake = wakeFlag();
    const port = createWorkerPort(worker, wake);
    const command = new ArrayBuffer(4);
    port.post({ type: 'transmit', id: 1, reader: fakeReaderName(), command, responseLength: 2 }, [command]);
    expect(worker.posted.map((post) => post.transfer)).toStrictEqual([[command]]);
    expect(Atomics.load(wake, 0)).toBe(1);
  });

  it('forwards messages to the listener', () => {
    const worker = new FakeWorkerHandle();
    const port = createWorkerPort(worker, wakeFlag());
    const onMessage = vi.fn();
    port.onMessage(onMessage);
    const message = { type: 'reader', name: fakeReaderName() };
    worker.emit('message', message);
    expect(onMessage).toHaveBeenCalledWith(message);
  });

  it('forwards crashes to the listener', () => {
    const worker = new FakeWorkerHandle();
    const port = createWorkerPort(worker, wakeFlag());
    const onError = vi.fn();
    port.onError(onError);
    const crash = new Error(faker.lorem.sentence());
    worker.emit('error', crash);
    expect(onError).toHaveBeenCalledWith(crash);
  });

  it('unrefs the worker', () => {
    const worker = new FakeWorkerHandle();
    createWorkerPort(worker, wakeFlag()).unref();
    expect(worker.unrefCount).toBe(1);
  });
});
