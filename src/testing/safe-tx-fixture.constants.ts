import { faker } from '@faker-js/faker';
import { testAbi } from '#src/testing/test-abi.constants.ts';
import { fakeUint, fakeAddress } from '#src/testing/faker.ts';
import { type Hex, type Address, encodeFunctionData } from 'viem';

/** The Safe used by the fixtures (random per run). */
export const SAFE_ADDRESS: Address = fakeAddress();
/** An ERC-20 token contract (random per run). */
export const TOKEN_ADDRESS: Address = fakeAddress();
/** A recipient (random per run). */
export const RECIPIENT: Address = fakeAddress();
/** The fixture nonce, a decimal string (random per run). */
export const NONCE: string = fakeUint(10_000n);
/** The amount of the fixture ERC-20 transfer (random per run). */
export const TRANSFER_AMOUNT: bigint = faker.number.bigInt({ min: 1n, max: 10n ** 24n });
/** ERC-20 transfer of {@link TRANSFER_AMOUNT} units to {@link RECIPIENT}. */
export const TRANSFER_DATA: Hex = encodeFunctionData({
  abi: testAbi,
  functionName: 'transfer',
  args: [RECIPIENT, TRANSFER_AMOUNT],
});
