import { expect, describe, test as it } from 'vitest';
import { fakeReaderNames } from '#src/testing/faker.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import { closePcscContext } from '#src/core/yubikey/pcsc-context.ts';

describe('closePcscContext', () => {
  it('closes every announced reader and the context, so their watchers stop', () => {
    const context = new FakeContext();
    const readers = fakeReaderNames(2).map((name) => new FakeReader(name));
    for (const reader of readers) {
      context.attach(reader, false);
    }
    closePcscContext(context);
    expect(readers.map((reader) => reader.closeCount)).toEqual([1, 1]);
    expect(context.closeCount).toBe(1);
  });

  it('closes the context when no reader was announced', () => {
    const context = new FakeContext();
    closePcscContext(context);
    expect(context.closeCount).toBe(1);
  });
});
