import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { PCSC_MESSAGES } from '#src/core/pcsc/pcsc.messages.ts';
import { FakePcscNative } from '#src/testing/fake-pcsc-native.ts';
import { fakeBytes, fakeReaderName } from '#src/testing/faker.ts';
import { pcscError, PcscEngine } from '#src/core/pcsc/pcsc-engine.ts';
import {
  SCARD_LEAVE_CARD,
  SCARD_RESET_CARD,
  SCARD_PROTOCOL_T1,
  SCARD_STATE_EMPTY,
  SCARD_E_NO_SERVICE,
  SCARD_STATE_PRESENT,
  SCARD_SHARE_EXCLUSIVE,
  SCARD_E_UNKNOWN_READER,
  SCARD_E_SERVICE_STOPPED,
  SCARD_E_SHARING_VIOLATION,
  SCARD_E_READER_UNAVAILABLE,
  SCARD_W_SECURITY_VIOLATION,
} from '#src/core/pcsc/pcsc.constants.ts';

/**
 * An engine over a fake library with one reader already announced and polled.
 *
 * @param {boolean} [isPresent] - Whether a card is in the reader (default `true`).
 *
 * @returns {{ native: FakePcscNative; engine: PcscEngine; reader: string }} The fake, the engine and the reader name.
 */
function engineWithReader(isPresent?: boolean): { native: FakePcscNative; engine: PcscEngine; reader: string } {
  const native = new FakePcscNative();
  const reader = fakeReaderName();
  native.plugReader(reader, isPresent ?? true);
  const engine = PcscEngine.open(native);
  engine.poll();
  return { native, engine, reader };
}

/**
 * A random APDU in a fresh `ArrayBuffer`, as the transmit request carries it.
 *
 * @returns {ArrayBuffer} The command bytes.
 */
function fakeCommand(): ArrayBuffer {
  return Uint8Array.from(fakeBytes(faker.number.int({ min: 5, max: 64 }))).buffer;
}

/**
 * A random request id.
 *
 * @returns {number} A positive integer.
 */
function fakeId(): number {
  return faker.number.int({ min: 1, max: 1_000_000 });
}

describe('PcscEngine.open', () => {
  it('fails with an actionable error when the context cannot be opened', () => {
    const native = new FakePcscNative();
    native.failNext('establishContext', SCARD_E_NO_SERVICE);
    expect(() => PcscEngine.open(native)).toThrow(PCSC_MESSAGES.noService);
  });
});

describe('PcscEngine.poll', () => {
  it('announces a new reader, then its first status', () => {
    const native = new FakePcscNative();
    const reader = fakeReaderName();
    native.plugReader(reader, true);
    expect(PcscEngine.open(native).poll()).toEqual([
      { type: 'reader', name: reader },
      { type: 'status', reader, state: SCARD_STATE_PRESENT },
    ]);
  });

  it('reports a state change once', () => {
    const { native, engine, reader } = engineWithReader(false);
    native.setPresent(reader, true);
    expect(engine.poll()).toEqual([{ type: 'status', reader, state: SCARD_STATE_PRESENT }]);
    expect(engine.poll()).toEqual([]);
  });

  it('reports a removed card', () => {
    const { native, engine, reader } = engineWithReader();
    native.setPresent(reader, false);
    expect(engine.poll()).toEqual([{ type: 'status', reader, state: SCARD_STATE_EMPTY }]);
  });
});

describe('PcscEngine.poll, readers that go away or stop being watched', () => {
  it('ends a reader that disappears', () => {
    const { native, engine, reader } = engineWithReader();
    native.unplugReader(reader);
    expect(engine.poll()).toEqual([{ type: 'end', reader }]);
    expect(engine.poll()).toEqual([]);
  });

  it('stops reporting the status of an unwatched reader', () => {
    const { native, engine, reader } = engineWithReader();
    expect(engine.handle({ type: 'unwatch', reader })).toEqual([]);
    native.setPresent(reader, false);
    expect(engine.poll()).toEqual([]);
  });
});

describe('PcscEngine.poll, failures', () => {
  it.each([SCARD_E_NO_SERVICE, SCARD_E_SERVICE_STOPPED])(
    'reports a stopped service as a context error (%d)',
    (code) => {
      const { native, engine } = engineWithReader();
      native.failNext('listReaders', code);
      expect(engine.poll()).toEqual([{ type: 'error', message: PCSC_MESSAGES.noService }]);
      native.plugReader(fakeReaderName());
      expect(engine.poll()).toEqual([]);
    },
  );

  it('reports a stopped service seen by the status query as a context error', () => {
    const { native, engine } = engineWithReader();
    native.failNext('getStatusChange', SCARD_E_NO_SERVICE);
    expect(engine.poll()).toEqual([{ type: 'error', message: PCSC_MESSAGES.noService }]);
  });

  it('retries on the next poll after any other failure', () => {
    const { native, engine, reader } = engineWithReader(false);
    native.setPresent(reader, true);
    native.failNext('getStatusChange', SCARD_E_UNKNOWN_READER);
    expect(engine.poll()).toEqual([]);
    expect(engine.poll()).toEqual([{ type: 'status', reader, state: SCARD_STATE_PRESENT }]);
  });
});

describe('PcscEngine.handle connect', () => {
  it('connects and replies with the protocol', () => {
    const { native, engine, reader } = engineWithReader();
    const id = fakeId();
    expect(engine.handle({ type: 'connect', id, reader, shareMode: SCARD_SHARE_EXCLUSIVE })).toEqual([
      { type: 'connected', id, protocol: SCARD_PROTOCOL_T1 },
    ]);
    expect(native.connects).toEqual([{ reader, shareMode: SCARD_SHARE_EXCLUSIVE }]);
  });

  it('reuses an open connection', () => {
    const { native, engine, reader } = engineWithReader();
    engine.handle({ type: 'connect', id: fakeId(), reader, shareMode: SCARD_SHARE_EXCLUSIVE });
    const id = fakeId();
    expect(engine.handle({ type: 'connect', id, reader, shareMode: SCARD_SHARE_EXCLUSIVE })).toEqual([
      { type: 'connected', id, protocol: SCARD_PROTOCOL_T1 },
    ]);
    expect(native.connects).toHaveLength(1);
  });

  it('replies to a failed connect with the PC/SC error', () => {
    const { native, engine, reader } = engineWithReader();
    native.failNext('connect', SCARD_E_SHARING_VIOLATION);
    const id = fakeId();
    expect(engine.handle({ type: 'connect', id, reader, shareMode: SCARD_SHARE_EXCLUSIVE })).toEqual([
      { type: 'failed', id, message: pcscError(SCARD_E_SHARING_VIOLATION, 'SCardConnect').message },
    ]);
  });
});

describe('PcscEngine.handle transmit', () => {
  it('transmits a command and replies with the response', () => {
    const { native, engine, reader } = engineWithReader();
    engine.handle({ type: 'connect', id: fakeId(), reader, shareMode: SCARD_SHARE_EXCLUSIVE });
    native.reply = fakeBytes(faker.number.int({ min: 2, max: 64 }));
    const command = fakeCommand();
    const sent = Buffer.from(new Uint8Array(command));
    const id = fakeId();
    const [reply] = engine.handle({ type: 'transmit', id, reader, command, responseLength: 4096 });
    expect(reply?.type === 'transmitted' && Buffer.from(reply.response).equals(native.reply)).toBe(true);
    expect(reply?.type === 'transmitted' && reply.id).toBe(id);
    expect(native.commands).toEqual([sent]);
  });

  it.each([true, false])('zeroes the command after transmit (success: %s)', (succeeds) => {
    const { native, engine, reader } = engineWithReader();
    engine.handle({ type: 'connect', id: fakeId(), reader, shareMode: SCARD_SHARE_EXCLUSIVE });
    if (!succeeds) {
      native.failNext('transmit', SCARD_E_READER_UNAVAILABLE);
    }
    const command = fakeCommand();
    engine.handle({ type: 'transmit', id: fakeId(), reader, command, responseLength: 4096 });
    expect(new Uint8Array(command).every((byte) => byte === 0)).toBe(true);
  });

  it('refuses to transmit on a reader without a connection, and zeroes the command', () => {
    const { engine, reader } = engineWithReader();
    const command = fakeCommand();
    const id = fakeId();
    expect(engine.handle({ type: 'transmit', id, reader, command, responseLength: 4096 })).toEqual([
      { type: 'failed', id, message: PCSC_MESSAGES.notConnected },
    ]);
    expect(new Uint8Array(command).every((byte) => byte === 0)).toBe(true);
  });

  it('fails the pending transmit and ends the reader when it disappears', () => {
    const { native, engine, reader } = engineWithReader();
    engine.handle({ type: 'connect', id: fakeId(), reader, shareMode: SCARD_SHARE_EXCLUSIVE });
    native.unplugReader(reader);
    native.failNext('transmit', SCARD_E_READER_UNAVAILABLE);
    const id = fakeId();
    expect(engine.handle({ type: 'transmit', id, reader, command: fakeCommand(), responseLength: 4096 })).toEqual([
      { type: 'failed', id, message: pcscError(SCARD_E_READER_UNAVAILABLE, 'SCardTransmit').message },
    ]);
    expect(engine.poll()).toEqual([{ type: 'end', reader }]);
  });
});

describe('PcscEngine.handle disconnect and shutdown', () => {
  it('disconnects with the disposition asked for', () => {
    const { native, engine, reader } = engineWithReader();
    engine.handle({ type: 'connect', id: fakeId(), reader, shareMode: SCARD_SHARE_EXCLUSIVE });
    const id = fakeId();
    expect(engine.handle({ type: 'disconnect', id, reader, disposition: SCARD_RESET_CARD })).toEqual([
      { type: 'disconnected', id },
    ]);
    expect(native.disconnects.map((call) => call.disposition)).toEqual([SCARD_RESET_CARD]);
  });

  it('replies to a disconnect without a connection at once', () => {
    const { native, engine, reader } = engineWithReader();
    const id = fakeId();
    expect(engine.handle({ type: 'disconnect', id, reader, disposition: SCARD_RESET_CARD })).toEqual([
      { type: 'disconnected', id },
    ]);
    expect(native.disconnects).toEqual([]);
  });

  it('replies to a failed disconnect with the PC/SC error', () => {
    const { native, engine, reader } = engineWithReader();
    engine.handle({ type: 'connect', id: fakeId(), reader, shareMode: SCARD_SHARE_EXCLUSIVE });
    native.failNext('disconnect', SCARD_E_READER_UNAVAILABLE);
    const id = fakeId();
    expect(engine.handle({ type: 'disconnect', id, reader, disposition: SCARD_RESET_CARD })).toEqual([
      { type: 'failed', id, message: pcscError(SCARD_E_READER_UNAVAILABLE, 'SCardDisconnect').message },
    ]);
  });

  it('releases the context and every handle on shutdown', () => {
    const { native, engine, reader } = engineWithReader();
    engine.handle({ type: 'connect', id: fakeId(), reader, shareMode: SCARD_SHARE_EXCLUSIVE });
    expect(engine.closed).toBe(false);
    expect(engine.handle({ type: 'shutdown' })).toEqual([]);
    expect(native.disconnects.map((call) => call.disposition)).toEqual([SCARD_LEAVE_CARD]);
    expect(native.released).toEqual([native.context]);
    expect(engine.closed).toBe(true);
    expect(engine.poll()).toEqual([]);
  });
});

describe('pcscError', () => {
  it.each([SCARD_E_NO_SERVICE, SCARD_E_SERVICE_STOPPED])('tells how to start the service for %d', (code) => {
    expect(pcscError(code, faker.word.verb()).message).toBe(PCSC_MESSAGES.noService);
  });

  it('explains a denied access', () => {
    expect(pcscError(SCARD_W_SECURITY_VIOLATION, faker.word.verb()).message).toBe(PCSC_MESSAGES.securityViolation);
  });

  it('names a known code with the operation', () => {
    const operation = faker.word.verb();
    expect(pcscError(SCARD_E_SHARING_VIOLATION, operation).message).toBe(
      PCSC_MESSAGES.failed(operation, 'SCARD_E_SHARING_VIOLATION'),
    );
  });

  it('shows an unknown code as 8 upper-case hex digits', () => {
    const operation = faker.word.verb();
    const code = faker.number.int({ min: 0x80_10_00_70, max: 0x80_10_00_ff });
    expect(pcscError(code, operation).message).toBe(
      PCSC_MESSAGES.failed(operation, `0x${code.toString(16).toUpperCase()}`),
    );
  });

  it('pads a small unknown code to 8 digits', () => {
    const operation = faker.word.verb();
    expect(pcscError(1, operation).message).toBe(PCSC_MESSAGES.failed(operation, '0x00000001'));
  });
});
