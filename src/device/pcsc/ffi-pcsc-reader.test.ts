import { faker } from '@faker-js/faker';
import { vi, expect, describe, test as it } from 'vitest';
import { FakeWorkerPort } from '#src/testing/fake-worker-port.ts';
import { PCSC_MESSAGES } from '#src/device/pcsc/pcsc.messages.ts';
import { fakeBytes, fakeReaderName } from '#src/testing/faker.ts';
import { FfiPcscContext } from '#src/device/pcsc/ffi-pcsc-context.ts';
import type { FfiPcscReader } from '#src/device/pcsc/ffi-pcsc-reader.ts';
import {
  SCARD_RESET_CARD,
  SCARD_PROTOCOL_T1,
  SCARD_STATE_PRESENT,
  SCARD_SHARE_EXCLUSIVE,
} from '#src/device/pcsc/pcsc.constants.ts';

/**
 * A reader announced through a fake port.
 *
 * @returns {{ port: FakeWorkerPort; reader: FfiPcscReader }} The port and the reader.
 * @throws {Error} If the context did not create the reader.
 */
function announcedReader(): { port: FakeWorkerPort; reader: FfiPcscReader } {
  const port = new FakeWorkerPort();
  const context = new FfiPcscContext(port);
  const name = fakeReaderName();
  port.deliver({ type: 'reader', name });
  const reader = context.readers[name];
  if (reader === undefined) {
    throw new Error('reader not announced');
  }
  return { port, reader };
}

/**
 * The id of the last request posted.
 *
 * @param {FakeWorkerPort} port - The fake port.
 *
 * @returns {number} The id.
 * @throws {Error} If the last request has no id.
 */
function lastId(port: FakeWorkerPort): number {
  const request = port.lastRequest();
  if (request === undefined || !('id' in request)) {
    throw new Error('no request with an id');
  }
  return request.id;
}

describe('FfiPcscReader requests', () => {
  it('connects through a request id and passes back the protocol', () => {
    const { port, reader } = announcedReader();
    const callback = vi.fn();
    reader.connect({ share_mode: SCARD_SHARE_EXCLUSIVE }, callback);
    expect(port.lastRequest()).toEqual({
      type: 'connect',
      id: lastId(port),
      reader: reader.name,
      shareMode: SCARD_SHARE_EXCLUSIVE,
    });
    port.deliver({ type: 'connected', id: lastId(port), protocol: SCARD_PROTOCOL_T1 });
    expect(callback).toHaveBeenCalledWith(null, SCARD_PROTOCOL_T1);
  });

  it('transfers the APDU instead of cloning it, and passes back the response', () => {
    const { port, reader } = announcedReader();
    const apdu = fakeBytes(faker.number.int({ min: 5, max: 64 }));
    const callback = vi.fn();
    const responseLength = faker.number.int({ min: 2, max: 4096 });
    reader.transmit(apdu, responseLength, SCARD_PROTOCOL_T1, callback);
    const [post] = port.posts;
    expect(post?.request.type === 'transmit' && Buffer.from(post.request.command).equals(apdu)).toBe(true);
    expect(post?.request.type === 'transmit' && post.transfer).toEqual([
      post?.request.type === 'transmit' && post.request.command,
    ]);
    const response = fakeBytes(faker.number.int({ min: 2, max: 64 }));
    port.deliver({ type: 'transmitted', id: lastId(port), response: Uint8Array.from(response).buffer });
    expect(callback).toHaveBeenCalledWith(null, response);
  });
});

describe('FfiPcscReader disconnect and failures', () => {
  it('disconnects with the disposition asked for', () => {
    const { port, reader } = announcedReader();
    const callback = vi.fn();
    reader.disconnect(SCARD_RESET_CARD, callback);
    expect(port.lastRequest()).toMatchObject({
      type: 'disconnect',
      reader: reader.name,
      disposition: SCARD_RESET_CARD,
    });
    port.deliver({ type: 'disconnected', id: lastId(port) });
    expect(callback).toHaveBeenCalledWith(null);
  });

  it('passes a failed request to the callback as an Error', () => {
    const { port, reader } = announcedReader();
    const callback = vi.fn();
    reader.transmit(fakeBytes(5), 4096, SCARD_PROTOCOL_T1, callback);
    const message = faker.lorem.sentence();
    port.deliver({ type: 'failed', id: lastId(port), message });
    expect(callback).toHaveBeenCalledWith(new Error(message), Buffer.alloc(0));
  });

  it('treats a reply of the wrong kind as an error', () => {
    const { port, reader } = announcedReader();
    const callback = vi.fn();
    reader.disconnect(SCARD_RESET_CARD, callback);
    port.deliver({ type: 'connected', id: lastId(port), protocol: SCARD_PROTOCOL_T1 });
    expect(callback).toHaveBeenCalledWith(new Error(PCSC_MESSAGES.unexpectedReply));
  });

  it('ignores a reply to an unknown id', () => {
    const { port, reader } = announcedReader();
    const callback = vi.fn();
    reader.connect({ share_mode: SCARD_SHARE_EXCLUSIVE }, callback);
    port.deliver({ type: 'connected', id: lastId(port) + 1, protocol: SCARD_PROTOCOL_T1 });
    expect(callback).not.toHaveBeenCalled();
  });
});

describe('FfiPcscReader close', () => {
  it('stops status events after close and tells the worker', () => {
    const { port, reader } = announcedReader();
    const statuses = vi.fn();
    reader.on('status', statuses);
    reader.close();
    port.deliver({ type: 'status', reader: reader.name, state: SCARD_STATE_PRESENT });
    expect(statuses).not.toHaveBeenCalled();
    expect(port.lastRequest()).toEqual({ type: 'unwatch', reader: reader.name });
  });
});
