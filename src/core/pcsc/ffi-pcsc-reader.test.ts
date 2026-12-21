import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { PCSC_MESSAGES } from '#src/core/pcsc/pcsc.messages.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import { FakeWorkerPort } from '#src/testing/fake-worker-port.ts';
import { FfiPcscReader } from '#src/core/pcsc/ffi-pcsc-reader.ts';
import { fakeBytes, fakeReaderName } from '#src/testing/faker.ts';
import { isStillPending } from '#src/testing/is-still-pending.ts';
import { FfiPcscContext } from '#src/core/pcsc/ffi-pcsc-context.ts';
import {
  SCARD_RESET_CARD,
  SCARD_PROTOCOL_T1,
  MAX_RESPONSE_BYTES,
  SCARD_STATE_PRESENT,
  SCARD_SHARE_EXCLUSIVE,
} from '#src/core/pcsc/pcsc.constants.ts';

/**
 * A reader announced through a fake port.
 *
 * @returns {{ port: FakeWorkerPort; reader: FfiPcscReader }} The port and the reader.
 * @throws {Error} If the context did not create the reader.
 */
function announcedReader(): { port: FakeWorkerPort; reader: FfiPcscReader } {
  const port = new FakeWorkerPort();
  const context = new FfiPcscContext(port);
  let announced: unknown;
  context.on('reader', (reader) => {
    announced = reader;
  });
  port.deliver({ type: 'reader', name: fakeReaderName() });
  if (!(announced instanceof FfiPcscReader)) {
    throw new Error('reader not announced');
  }
  return { port, reader: announced };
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
  it('connects exclusively through a request id', async () => {
    const { port, reader } = announcedReader();
    const connecting = reader.connect();
    expect(port.lastRequest()).toStrictEqual({
      type: 'connect',
      id: lastId(port),
      reader: reader.name,
      shareMode: SCARD_SHARE_EXCLUSIVE,
    });
    port.deliver({ type: 'connected', id: lastId(port), protocol: SCARD_PROTOCOL_T1 });
    await expect(connecting).resolves.toBeUndefined();
  });

  it('transfers the APDU instead of cloning it, and resolves the response', async () => {
    const { port, reader } = announcedReader();
    const apdu = fakeBytes(faker.number.int({ min: 5, max: 64 }));
    const transmitting = reader.transmit(apdu);
    const [post] = port.posts;
    expect(post?.request).toMatchObject({ type: 'transmit', responseLength: MAX_RESPONSE_BYTES });
    expect(post?.request.type === 'transmit' && Buffer.from(post.request.command).equals(apdu)).toBe(true);
    expect(post?.request.type === 'transmit' && post.transfer).toStrictEqual([
      post?.request.type === 'transmit' && post.request.command,
    ]);
    const response = fakeBytes(faker.number.int({ min: 2, max: 64 }));
    port.deliver({ type: 'transmitted', id: lastId(port), response: Uint8Array.from(response).buffer });
    await expect(transmitting).resolves.toStrictEqual(response);
  });
});

describe('FfiPcscReader disconnect and failures', () => {
  it('disconnects with a card reset', async () => {
    const { port, reader } = announcedReader();
    const disconnecting = reader.disconnect();
    expect(port.lastRequest()).toMatchObject({
      type: 'disconnect',
      reader: reader.name,
      disposition: SCARD_RESET_CARD,
    });
    port.deliver({ type: 'disconnected', id: lastId(port) });
    await expect(disconnecting).resolves.toBeUndefined();
  });

  it('rejects with the message of a failed request', async () => {
    const { port, reader } = announcedReader();
    const transmitting = reader.transmit(fakeBytes(5));
    const message = faker.lorem.sentence();
    port.deliver({ type: 'failed', id: lastId(port), message });
    await expect(transmitting).rejects.toThrow(message);
  });

  it('treats a reply of the wrong kind as an error', async () => {
    const { port, reader } = announcedReader();
    const replies = [reader.connect(), reader.transmit(fakeBytes(5)), reader.disconnect()].map(resultOrError);
    for (const { request } of port.posts) {
      const id = 'id' in request ? request.id : 0;
      port.deliver(
        request.type === 'disconnect' ? { type: 'connected', id, protocol: 0 } : { type: 'disconnected', id },
      );
    }
    const outcomes = await Promise.all(replies);
    expect(outcomes.map((outcome) => asError(outcome).message)).toStrictEqual(
      replies.map(() => PCSC_MESSAGES.unexpectedReply),
    );
  });

  it('ignores a reply to an unknown id', async () => {
    const { port, reader } = announcedReader();
    const connecting = reader.connect();
    port.deliver({ type: 'connected', id: lastId(port) + 1, protocol: SCARD_PROTOCOL_T1 });
    expect(await isStillPending(connecting)).toBe(true);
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
    expect(port.lastRequest()).toStrictEqual({ type: 'unwatch', reader: reader.name });
  });
});
