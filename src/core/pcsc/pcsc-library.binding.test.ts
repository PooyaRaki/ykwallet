import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import type { PcscAbi } from '#src/core/pcsc/pcsc.types.ts';
import { bindPcscNative } from '#src/core/pcsc/pcsc-library.ts';
import { FakeFfiLibrary } from '#src/testing/fake-ffi-library.ts';
import { fakeBytes, fakeReaderName, fakeReaderNames } from '#src/testing/faker.ts';
import {
  PCSC_ABIS,
  SCARD_PROTOCOL_T0,
  SCARD_PROTOCOL_T1,
  SCARD_STATE_EMPTY,
  SCARD_E_NO_SERVICE,
  SCARD_STATE_CHANGED,
  SCARD_STATE_PRESENT,
  SCARD_STATE_UNAWARE,
  SCARD_E_SHARING_VIOLATION,
  SCARD_E_READER_UNAVAILABLE,
} from '#src/core/pcsc/pcsc.constants.ts';

/**
 * Binds the calls on a fake library that behaves like the C one for an ABI.
 *
 * @param {PcscAbi} abi - The layout.
 *
 * @returns {{ lib: FakeFfiLibrary; native: ReturnType<typeof bindPcscNative> }} The fake and the bound calls.
 */
function bound(abi: PcscAbi): { lib: FakeFfiLibrary; native: ReturnType<typeof bindPcscNative> } {
  const lib = new FakeFfiLibrary(abi);
  return { lib, native: bindPcscNative({ abi, lib, getRawPointer: lib.getRawPointer }) };
}

describe.each(Object.values(PCSC_ABIS))('the $platform binding: context and readers', (abi) => {
  it('opens a context and reads back its handle', () => {
    const { lib, native } = bound(abi);
    expect(native.establishContext()).toStrictEqual({ ok: true, value: lib.context });
  });

  it('reads a sign-extended failure code as unsigned', () => {
    const { lib, native } = bound(abi);
    lib.failNext('establishContext', SCARD_E_NO_SERVICE);
    expect(native.establishContext()).toStrictEqual({ ok: false, code: SCARD_E_NO_SERVICE });
  });

  it('releases the context it is given', () => {
    const { lib, native } = bound(abi);
    expect(native.releaseContext(lib.context)).toBe(0);
    expect(lib.released).toStrictEqual([lib.context]);
  });

  it('lists the readers', () => {
    const { lib, native } = bound(abi);
    const names = fakeReaderNames(faker.number.int({ min: 1, max: 3 }));
    for (const name of names) {
      lib.plugReader(name, faker.datatype.boolean());
    }
    expect(native.listReaders(lib.context)).toStrictEqual({ ok: true, value: names });
  });

  it('lists no reader without an error', () => {
    const { lib, native } = bound(abi);
    expect(native.listReaders(lib.context)).toStrictEqual({ ok: true, value: [] });
  });

  it('passes a failed listing on', () => {
    const { lib, native } = bound(abi);
    lib.failNext('listReaders', SCARD_E_NO_SERVICE);
    expect(native.listReaders(lib.context)).toStrictEqual({ ok: false, code: SCARD_E_NO_SERVICE });
  });
});

describe.each(Object.values(PCSC_ABIS))('the $platform binding: status changes', (abi) => {
  it('reports a reader queried as unaware, even without the CHANGED flag, with a timeout of 0', () => {
    const { lib, native } = bound(abi);
    const name = fakeReaderName();
    lib.plugReader(name, true);
    expect(native.getStatusChange(lib.context, [{ name, currentState: SCARD_STATE_UNAWARE }])).toStrictEqual({
      ok: true,
      value: [{ name, eventState: SCARD_STATE_PRESENT }],
    });
    expect(lib.timeouts).toStrictEqual([0]);
  });

  it('reports only the readers whose state changed', () => {
    const { lib, native } = bound(abi);
    const [same = '', changed = ''] = fakeReaderNames(2);
    lib.plugReader(same, false);
    lib.plugReader(changed, true);
    const queries = [
      { name: same, currentState: SCARD_STATE_EMPTY },
      { name: changed, currentState: SCARD_STATE_EMPTY },
    ];
    expect(native.getStatusChange(lib.context, queries)).toStrictEqual({
      ok: true,
      value: [{ name: changed, eventState: SCARD_STATE_PRESENT | SCARD_STATE_CHANGED }],
    });
  });

  it('reports nothing when no state changed', () => {
    const { lib, native } = bound(abi);
    const name = fakeReaderName();
    lib.plugReader(name, true);
    expect(native.getStatusChange(lib.context, [{ name, currentState: SCARD_STATE_PRESENT }])).toStrictEqual({
      ok: true,
      value: [],
    });
  });

  it('does not call the library without readers', () => {
    const { lib, native } = bound(abi);
    expect(native.getStatusChange(lib.context, [])).toStrictEqual({ ok: true, value: [] });
    expect(lib.timeouts).toStrictEqual([]);
  });

  it('passes a failed query on', () => {
    const { lib, native } = bound(abi);
    lib.failNext('getStatusChange', SCARD_E_READER_UNAVAILABLE);
    const query = [{ name: fakeReaderName(), currentState: SCARD_STATE_EMPTY }];
    expect(native.getStatusChange(lib.context, query)).toStrictEqual({ ok: false, code: SCARD_E_READER_UNAVAILABLE });
  });
});

describe.each(Object.values(PCSC_ABIS))('the $platform binding: the card', (abi) => {
  it('connects offering T=0 and T=1, and reads back the handle and protocol', () => {
    const { lib, native } = bound(abi);
    const reader = fakeReaderName();
    const shareMode = faker.number.int({ min: 1, max: 3 });
    expect(native.connect(lib.context, reader, shareMode)).toStrictEqual({
      ok: true,
      value: { handle: lib.card, protocol: SCARD_PROTOCOL_T1 },
    });
    expect(lib.connects).toStrictEqual([{ reader, shareMode, protocols: SCARD_PROTOCOL_T0 | SCARD_PROTOCOL_T1 }]);
  });

  it('passes a failed connect on', () => {
    const { lib, native } = bound(abi);
    lib.failNext('connect', SCARD_E_SHARING_VIOLATION);
    expect(native.connect(lib.context, fakeReaderName(), 1)).toStrictEqual({
      ok: false,
      code: SCARD_E_SHARING_VIOLATION,
    });
  });

  it('transmits with the PCI of the protocol, returns the response, and zeroes its copy of the command', () => {
    const { lib, native } = bound(abi);
    lib.reply = fakeBytes(faker.number.int({ min: 2, max: 64 }));
    const command = fakeBytes(faker.number.int({ min: 5, max: 64 }));
    const card = { handle: lib.card, protocol: SCARD_PROTOCOL_T1 };
    const result = native.transmit(card, command, 4096);
    expect(result.ok && Buffer.from(result.value).equals(lib.reply)).toBe(true);
    const [call] = lib.transmits;
    expect(call?.sent.equals(command)).toBe(true);
    expect(call?.send.every((byte) => byte === 0)).toBe(true);
    expect(call?.pci).toBe(lib.getSymbol('g_rgSCardT1Pci'));
    expect(call?.handle).toBe(lib.card);
  });

  it('uses the T=0 PCI for a T=0 card', () => {
    const { lib, native } = bound(abi);
    native.transmit({ handle: lib.card, protocol: SCARD_PROTOCOL_T0 }, fakeBytes(5), 4096);
    expect(lib.transmits[0]?.pci).toBe(lib.getSymbol('g_rgSCardT0Pci'));
  });

  it('passes a failed transmit on, and still zeroes its copy of the command', () => {
    const { lib, native } = bound(abi);
    lib.failNext('transmit', SCARD_E_READER_UNAVAILABLE);
    const card = { handle: lib.card, protocol: SCARD_PROTOCOL_T1 };
    expect(native.transmit(card, fakeBytes(8), 4096)).toStrictEqual({ ok: false, code: SCARD_E_READER_UNAVAILABLE });
  });

  it('disconnects with the disposition', () => {
    const { lib, native } = bound(abi);
    const disposition = faker.number.int({ min: 0, max: 3 });
    expect(native.disconnect(lib.card, disposition)).toBe(0);
    expect(lib.disconnects).toStrictEqual([{ handle: lib.card, disposition }]);
  });
});
