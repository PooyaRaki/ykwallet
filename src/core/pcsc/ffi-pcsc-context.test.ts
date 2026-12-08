import { faker } from '@faker-js/faker';
import { vi, expect, describe, test as it } from 'vitest';
import { PCSC_MESSAGES } from '#src/core/pcsc/pcsc.messages.ts';
import { FakeWorkerPort } from '#src/testing/fake-worker-port.ts';
import { FfiPcscContext } from '#src/core/pcsc/ffi-pcsc-context.ts';
import type { PcscReader } from '#src/core/pcsc/pcsc-context.types.ts';
import { fakeReaderName, fakeReaderNames } from '#src/testing/faker.ts';
import { SCARD_STATE_PRESENT, SCARD_SHARE_EXCLUSIVE } from '#src/core/pcsc/pcsc.constants.ts';

/**
 * A context over a fake port, with readers announced.
 *
 * @param {number} count - How many readers to announce.
 *
 * @returns {{ port: FakeWorkerPort; context: FfiPcscContext; names: string[] }} The port, the context and the names.
 */
function contextWithReaders(count: number): { port: FakeWorkerPort; context: FfiPcscContext; names: string[] } {
  const port = new FakeWorkerPort();
  const context = new FfiPcscContext(port);
  const names = fakeReaderNames(count);
  for (const name of names) {
    port.deliver({ type: 'reader', name });
  }
  return { port, context, names };
}

describe('FfiPcscContext readers', () => {
  it('announces readers and keeps the readers map in step', () => {
    const port = new FakeWorkerPort();
    const context = new FfiPcscContext(port);
    const announced: string[] = [];
    context.on('reader', (reader: PcscReader) => announced.push(reader.name));
    const names = fakeReaderNames(2);
    for (const name of names) {
      port.deliver({ type: 'reader', name });
    }
    expect(announced).toEqual(names);
    expect(Object.keys(context.readers)).toEqual(names);
  });

  it('ends a reader that went away and drops it from the map', () => {
    const { port, context, names } = contextWithReaders(2);
    const [gone = '', kept = ''] = names;
    const reader = context.readers[gone];
    const ended = vi.fn();
    reader?.on('end', ended);
    port.deliver({ type: 'end', reader: gone });
    expect(ended).toHaveBeenCalledOnce();
    expect(Object.keys(context.readers)).toEqual([kept]);
  });

  it('forwards a status to its reader', () => {
    const { port, context, names } = contextWithReaders(1);
    const [name = ''] = names;
    const statuses: unknown[] = [];
    context.readers[name]?.on('status', (status) => statuses.push(status));
    port.deliver({ type: 'status', reader: name, state: SCARD_STATE_PRESENT });
    expect(statuses).toEqual([{ state: SCARD_STATE_PRESENT }]);
  });

  it('ignores readers announced after close', () => {
    const port = new FakeWorkerPort();
    const context = new FfiPcscContext(port);
    context.close();
    port.deliver({ type: 'reader', name: fakeReaderName() });
    expect(context.readers).toEqual({});
  });
});

describe('FfiPcscContext errors', () => {
  it('emits an error on a message that fails the schema', () => {
    const { port, context } = contextWithReaders(0);
    const errors: Error[] = [];
    context.on('error', (error: Error) => errors.push(error));
    port.deliver({ type: 'status', reader: fakeReaderName(), state: faker.lorem.word() });
    expect(errors.map((error) => error.message)).toEqual([PCSC_MESSAGES.malformedMessage]);
  });

  it('emits a context error, and a reader error on its reader', () => {
    const { port, context, names } = contextWithReaders(1);
    const [name = ''] = names;
    const contextErrors: string[] = [];
    const readerErrors: string[] = [];
    context.on('error', (error: Error) => contextErrors.push(error.message));
    context.readers[name]?.on('error', (error: Error) => readerErrors.push(error.message));
    const [first, second] = [faker.lorem.sentence(), faker.lorem.sentence()];
    port.deliver({ type: 'error', message: first });
    port.deliver({ type: 'error', reader: name, message: second });
    expect(contextErrors).toEqual([first]);
    expect(readerErrors).toEqual([second]);
  });

  it('drops an error nobody listens to instead of throwing', () => {
    const { port } = contextWithReaders(1);
    expect(() => port.deliver({ type: 'error', message: faker.lorem.sentence() })).not.toThrow();
  });

  it('emits an error when the worker crashes, and fails the pending requests', () => {
    const { port, context, names } = contextWithReaders(1);
    const [name = ''] = names;
    const errors: Error[] = [];
    context.on('error', (error: Error) => errors.push(error));
    const callback = vi.fn();
    context.readers[name]?.connect({ share_mode: SCARD_SHARE_EXCLUSIVE }, callback);
    const crash = new Error(faker.lorem.sentence());
    port.crash(crash);
    expect(errors).toEqual([crash]);
    expect(callback).toHaveBeenCalledWith(new Error(crash.message), 0);
  });
});

describe('FfiPcscContext shutdown', () => {
  it('shuts the worker down once the context and every reader are closed', () => {
    const { port, context } = contextWithReaders(2);
    const readers = Object.values(context.readers);
    context.close();
    readers[0]?.close();
    expect(port.requestTypes()).not.toContain('shutdown');
    readers[1]?.close();
    readers[1]?.close();
    context.close();
    expect(port.requestTypes().filter((type) => type === 'shutdown')).toHaveLength(1);
    expect(port.unrefCount).toBe(1);
  });

  it('shuts down at close when no reader is open', () => {
    const { port, context } = contextWithReaders(0);
    context.close();
    expect(port.requestTypes()).toEqual(['shutdown']);
  });

  it('does not wait for a reader that went away', () => {
    const { port, context, names } = contextWithReaders(1);
    port.deliver({ type: 'end', reader: names[0] });
    context.close();
    expect(port.requestTypes()).toEqual(['shutdown']);
  });
});
