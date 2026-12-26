import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeWord, fakeBytes } from '#src/testing/faker.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { createAddressModule } from '#src/modules/address/address.module.ts';

describe('createAddressModule', () => {
  it('checks the arguments without running the command', () => {
    const stdout = new FakeOutput();
    const { check } = createAddressModule({ stdout, random: fakeBytes });
    expect(() => check([])).not.toThrow();
    expect(() => check([fakeWord()])).toThrow(ADDRESS_MESSAGES.noArguments(ADDRESS_MESSAGES.usage));
    expect(stdout.text).toBe('');
  });
});
