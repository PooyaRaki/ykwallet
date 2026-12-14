import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { size, slice, type Hex, type Address } from 'viem';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { decodeCalldata } from '#src/modules/safe/sign/safe/calldata-decoder.ts';
import { fakeUint, fakeAddress, fakeSafeTxFixture } from '#src/testing/faker.ts';
import type { MultiSendDeployment } from '#src/modules/safe/sign/safe/safe.types.ts';
import { multiSendData, packMultiSend, encodeTestCall } from '#src/testing/safe-tx-fixture.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const owner: Address = fixture.recipient;
const sentinel = fakeAddress();
const transferFromAmount = BigInt(fakeUint());
const deployment: MultiSendDeployment = { label: faker.lorem.words(3), defaultsZeroToSelf: faker.datatype.boolean() };

/** Known calls: function, arguments, and the named arguments the decoder must return. */
const KNOWN_CALLS = [
  [
    'transfer',
    [fixture.recipient, fixture.transferAmount],
    [
      ['to', fixture.recipient],
      ['amount', fixture.transferAmount],
    ],
  ],
  [
    'approve',
    [fixture.tokenAddress, 2n ** 256n - 1n],
    [
      ['spender', fixture.tokenAddress],
      ['amount', 2n ** 256n - 1n],
    ],
  ],
  [
    'transferFrom',
    [fixture.safeAddress, fixture.recipient, transferFromAmount],
    [
      ['from', fixture.safeAddress],
      ['to', fixture.recipient],
      ['amount', transferFromAmount],
    ],
  ],
  [
    'addOwnerWithThreshold',
    [owner, 2n],
    [
      ['owner', owner],
      ['threshold', 2n],
    ],
  ],
  [
    'removeOwner',
    [sentinel, owner, 1n],
    [
      ['prevOwner', sentinel],
      ['owner', owner],
      ['threshold', 1n],
    ],
  ],
  [
    'swapOwner',
    [sentinel, owner, fixture.tokenAddress],
    [
      ['prevOwner', sentinel],
      ['oldOwner', owner],
      ['newOwner', fixture.tokenAddress],
    ],
  ],
  ['changeThreshold', [3n], [['threshold', 3n]]],
  ['enableModule', [fixture.tokenAddress], [['module', fixture.tokenAddress]]],
  [
    'disableModule',
    [sentinel, fixture.tokenAddress],
    [
      ['prevModule', sentinel],
      ['module', fixture.tokenAddress],
    ],
  ],
  ['setGuard', [fixture.tokenAddress], [['guard', fixture.tokenAddress]]],
  ['setModuleGuard', [fixture.tokenAddress], [['moduleGuard', fixture.tokenAddress]]],
  ['setFallbackHandler', [fixture.tokenAddress], [['handler', fixture.tokenAddress]]],
] as const;

describe('decodeCalldata known functions', () => {
  it.each(KNOWN_CALLS)('decodes %s with its argument names', (name, args, expected) => {
    const data = encodeTestCall(name, args);
    expect(decodeCalldata(data)).toStrictEqual({
      kind: 'function',
      name,
      args: expected.map(([argName, value]) => ({ name: argName, value })),
    });
  });

  it('accepts upper-case hex digits in the calldata', () => {
    expect(decodeCalldata(`0x${fixture.transferData.slice(2).toUpperCase()}`)).toMatchObject({
      kind: 'function',
      name: 'transfer',
    });
  });
});

describe('decodeCalldata unknown and non-canonical calldata', () => {
  it('reports empty calldata as no call', () => {
    expect(decodeCalldata('0x')).toStrictEqual({ kind: 'none' });
  });

  it('reports an unknown selector', () => {
    expect(decodeCalldata(`0x12345678${'ab'.repeat(2)}`)).toStrictEqual({
      kind: 'unknown',
      selector: '0x12345678',
      reason: 'unknown function selector',
    });
  });

  it('reports calldata shorter than a selector', () => {
    expect(decodeCalldata('0x1234')).toStrictEqual({
      kind: 'unknown',
      selector: undefined,
      reason: 'calldata is shorter than a function selector',
    });
  });

  const nonCanonical: [string, Hex][] = [
    ['truncated arguments', slice(fixture.transferData, 0, size(fixture.transferData) - 1)],
    ['trailing bytes', `${fixture.transferData}00`],
    ['dirty upper bits in an address', `0xa9059cbb${'ff'.repeat(12)}${fixture.transferData.slice(34)}`],
    ['a non-canonical bytes offset', `0x8d80ff0a${'40'.padStart(64, '0')}${'00'.repeat(64)}`],
  ];

  it.each(nonCanonical)('reports %s as unknown, not as the known function', (_name, data) => {
    expect(decodeCalldata(data)).toStrictEqual({
      kind: 'unknown',
      selector: slice(data, 0, 4),
      reason: 'arguments are not a canonical ABI encoding for this selector',
    });
  });
});

describe('decodeCalldata MultiSend', () => {
  it('decodes each inner transaction one level deep, for a verified MultiSend deployment', () => {
    const first = { operation: 0, to: fixture.tokenAddress, value: 0n, data: fixture.transferData } as const;
    const second = { operation: 1, to: fixture.recipient, value: 1n, data: '0xdeadbeef' } as const;
    expect(decodeCalldata(multiSendData(packMultiSend([first, second])), deployment)).toStrictEqual({
      kind: 'multiSend',
      deployment,
      transactions: [
        {
          transaction: first,
          call: {
            kind: 'function',
            name: 'transfer',
            args: [
              { name: 'to', value: fixture.recipient },
              { name: 'amount', value: fixture.transferAmount },
            ],
          },
        },
        {
          transaction: second,
          call: { kind: 'unknown', selector: '0xdeadbeef', reason: 'unknown function selector' },
        },
      ],
    });
  });

  it('reports multiSend calldata as unknown when no verified MultiSend deployment runs it', () => {
    const data = multiSendData(
      packMultiSend([{ operation: 0, to: fixture.tokenAddress, value: 0n, data: fixture.transferData }]),
    );
    expect(decodeCalldata(data)).toStrictEqual({
      kind: 'unknown',
      selector: '0x8d80ff0a',
      reason: 'multiSend only runs as the Safe through a DELEGATECALL to a canonical MultiSend',
    });
  });

  it('reports a nested multiSend as unknown, since an inner CALL does not run it as the Safe', () => {
    const nested = multiSendData(
      packMultiSend([{ operation: 0, to: fixture.tokenAddress, value: 0n, data: fixture.transferData }]),
    );
    const outer = multiSendData(packMultiSend([{ operation: 0, to: fixture.recipient, value: 0n, data: nested }]));
    const decoded = decodeCalldata(outer, deployment);
    expect(decoded.kind === 'multiSend' && decoded.transactions[0]?.call).toStrictEqual({
      kind: 'unknown',
      selector: '0x8d80ff0a',
      reason: 'multiSend only runs as the Safe through a DELEGATECALL to a canonical MultiSend',
    });
  });

  it('throws on a malformed packed payload', () => {
    expect(() => decodeCalldata(multiSendData('0x00'), deployment)).toThrow('Malformed MultiSend payload');
  });
});
