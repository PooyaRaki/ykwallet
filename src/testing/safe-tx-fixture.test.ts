import { faker } from '@faker-js/faker';
import { encodeFunctionData } from 'viem';
import { fakeAddress } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { testAbi } from '#src/testing/testing.constants.ts';
import { encodeTestCall } from '#src/testing/safe-tx-fixture.ts';

describe('encodeTestCall', () => {
  it('encodes like viem', () => {
    const to = fakeAddress();
    const amount = faker.number.bigInt({ min: 1n, max: 2n ** 128n });
    expect(encodeTestCall('transfer', [to, amount])).toBe(
      encodeFunctionData({ abi: testAbi, functionName: 'transfer', args: [to, amount] }),
    );
  });

  it('refuses a function the test ABI does not have', () => {
    const name = faker.lorem.word();
    expect(() => encodeTestCall(name, [])).toThrow(`The test ABI has no function ${name}`);
  });
});
