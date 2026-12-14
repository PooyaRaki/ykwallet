import { faker } from '@faker-js/faker';
import { vi, expect, describe, test as it } from 'vitest';
import type { PcscReader } from '#src/core/pcsc/pcsc.types.ts';
import { PCSC_MESSAGES } from '#src/core/pcsc/pcsc.messages.ts';
import { FakeWorkerPort } from '#src/testing/fake-worker-port.ts';
import { FfiPcscContext } from '#src/core/pcsc/ffi-pcsc-context.ts';
import { SCARD_STATE_PRESENT } from '#src/core/pcsc/pcsc.constants.ts';
import { fakeReaderName, fakeReaderNames } from '#src/testing/faker.ts';

/**
 * A context over a fake port, with readers announced.
 *
 * @param {number} count - How many readers to announce.
 *
 * @returns {{ port: FakeWorkerPort; context: FfiPcscContext; readers: PcscReader[] }} The port, the context and the
 * readers it announced, in order.
 */
function contextWithReaders(count: number): { port: FakeWorkerPort; context: FfiPcscContext; readers: PcscReader[] } {
  const port = new FakeWorkerPort();
  const context = new FfiPcscContext(port);
  const readers: PcscReader[] = [];
  context.on('reader', (reader: PcscReader) => {
    readers.push(reader);
  });
  for (const name of fakeReaderNames(count)) {
    port.deliver({ type: 'reader', name });
  }
  return { port, context, readers };
}

describe('FfiPcscContext readers', () => {
  it('announces each reader the worker finds', () => {
    const port = new FakeWorkerPort();
    const context = new FfiPcscContext(port);
    const announced: string[] = [];
    context.on('reader', (reader: PcscReader) => {
      announced.push(reader.name);
    });
    const names = fakeReaderNames(2);
    for (const name of names) {
      port.deliver({ type: 'reader', name });
    }
    expect(announced).toStrictEqual(names);
  });

  it('ends a reader that went away', () => {
    const { port, readers } = contextWithReaders(2);
    const ended = vi.fn();
    readers[0]?.on('end', ended);
    port.deliver({ type: 'end', reader: readers[0]?.name });
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('tells its reader whether a card is present', () => {
    const { port, readers } = contextWithReaders(1);
    const [reader] = readers;
    const statuses: boolean[] = [];
    reader?.on('status', (isCardPresent: boolean) => {
      statuses.push(isCardPresent);
    });
    port.deliver({ type: 'status', reader: reader?.name, state: SCARD_STATE_PRESENT });
    port.deliver({ type: 'status', reader: reader?.name, state: 0 });
    expect(statuses).toStrictEqual([true, false]);
  });

  it('ignores readers announced after close', () => {
    const { port, context, readers } = contextWithReaders(0);
    context.close();
    port.deliver({ type: 'reader', name: fakeReaderName() });
    expect(readers).toStrictEqual([]);
  });
});

describe('FfiPcscContext errors', () => {
  it('emits an error on a message that fails the schema', () => {
    const { port, context } = contextWithReaders(0);
    const errors: Error[] = [];
    context.on('error', (error: Error) => {
      errors.push(error);
    });
    port.deliver({ type: 'status', reader: fakeReaderName(), state: faker.lorem.word() });
    expect(errors.map((error) => error.message)).toStrictEqual([PCSC_MESSAGES.malformedMessage]);
  });

  it('emits a context error, and a reader error on its reader', () => {
    const { port, context, readers } = contextWithReaders(1);
    const [reader] = readers;
    const contextErrors: string[] = [];
    const readerErrors: string[] = [];
    context.on('error', (error: Error) => {
      contextErrors.push(error.message);
    });
    reader?.on('error', (error: Error) => {
      readerErrors.push(error.message);
    });
    const [first, second] = [faker.lorem.sentence(), faker.lorem.sentence()];
    port.deliver({ type: 'error', message: first });
    port.deliver({ type: 'error', reader: reader?.name, message: second });
    expect(contextErrors).toStrictEqual([first]);
    expect(readerErrors).toStrictEqual([second]);
  });

  it('drops an error nobody listens to instead of throwing', () => {
    const { port } = contextWithReaders(1);
    expect(() => port.deliver({ type: 'error', message: faker.lorem.sentence() })).not.toThrow();
  });

  it('emits an error when the worker crashes, and fails the pending requests', async () => {
    const { port, context, readers } = contextWithReaders(1);
    const errors: Error[] = [];
    context.on('error', (error: Error) => {
      errors.push(error);
    });
    const connecting = readers[0]?.connect();
    const crash = new Error(faker.lorem.sentence());
    port.crash(crash);
    expect(errors).toStrictEqual([crash]);
    await expect(connecting).rejects.toThrow(crash.message);
  });
});

describe('FfiPcscContext shutdown', () => {
  it('closes every reader at close, then shuts the worker down once', () => {
    const { port, context, readers } = contextWithReaders(2);
    context.close();
    context.close();
    expect(port.posts.map((post) => post.request)).toStrictEqual([
      ...readers.map((reader) => ({ type: 'unwatch', reader: reader.name })),
      { type: 'shutdown' },
    ]);
    expect(port.unrefCount).toBe(1);
  });

  it('does not wait for a reader that went away', () => {
    const { port, context, readers } = contextWithReaders(1);
    port.deliver({ type: 'end', reader: readers[0]?.name });
    context.close();
    expect(port.requestTypes()).toStrictEqual(['shutdown']);
  });
});
