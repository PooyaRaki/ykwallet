import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { size, slice, type Hex, type Address } from 'viem';
import { fakeUint, fakeAddress } from '#src/testing/faker.ts';
import { encodeTestCall } from '#src/testing/test-calldata.ts';
import { decodeCalldata } from '#src/features/sign/safe/calldata-decoder.ts';
import type { MultiSendDeployment } from '#src/features/sign/safe/safe.types.ts';
import { multiSendData, packMultiSend } from '#src/testing/multisend-fixture.ts';
import {
  RECIPIENT,
  SAFE_ADDRESS,
  TOKEN_ADDRESS,
  TRANSFER_DATA,
  TRANSFER_AMOUNT,
} from '#src/testing/safe-tx-fixture.constants.ts';

const owner: Address = RECIPIENT;
const sentinel = fakeAddress();
const transferFromAmount = BigInt(fakeUint());
const deployment: MultiSendDeployment = { label: faker.lorem.words(3), defaultsZeroToSelf: faker.datatype.boolean() };

/** Known calls: function, arguments, and the named arguments the decoder must return. */
const KNOWN_CALLS = [
  [
    'transfer',
    [RECIPIENT, TRANSFER_AMOUNT],
    [
      ['to', RECIPIENT],
      ['amount', TRANSFER_AMOUNT],
    ],
  ],
  [
    'approve',
    [TOKEN_ADDRESS, 2n ** 256n - 1n],
    [
      ['spender', TOKEN_ADDRESS],
      ['amount', 2n ** 256n - 1n],
    ],
  ],
  [
    'transferFrom',
    [SAFE_ADDRESS, RECIPIENT, transferFromAmount],
    [
      ['from', SAFE_ADDRESS],
      ['to', RECIPIENT],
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
    [sentinel, owner, TOKEN_ADDRESS],
    [
      ['prevOwner', sentinel],
      ['oldOwner', owner],
      ['newOwner', TOKEN_ADDRESS],
    ],
  ],
  ['changeThreshold', [3n], [['threshold', 3n]]],
  ['enableModule', [TOKEN_ADDRESS], [['module', TOKEN_ADDRESS]]],
  [
    'disableModule',
    [sentinel, TOKEN_ADDRESS],
    [
      ['prevModule', sentinel],
      ['module', TOKEN_ADDRESS],
    ],
  ],
  ['setGuard', [TOKEN_ADDRESS], [['guard', TOKEN_ADDRESS]]],
  ['setModuleGuard', [TOKEN_ADDRESS], [['moduleGuard', TOKEN_ADDRESS]]],
  ['setFallbackHandler', [TOKEN_ADDRESS], [['handler', TOKEN_ADDRESS]]],
] as const;

describe('decodeCalldata known functions', () => {
  it.each(KNOWN_CALLS)('decodes %s with its argument names', (name, args, expected) => {
    const data = encodeTestCall(name, args);
    expect(decodeCalldata(data)).toEqual({
      kind: 'function',
      name,
      args: expected.map(([argName, value]) => ({ name: argName, value })),
    });
  });

  it('accepts upper-case hex digits in the calldata', () => {
    expect(decodeCalldata(`0x${TRANSFER_DATA.slice(2).toUpperCase()}`)).toMatchObject({
      kind: 'function',
      name: 'transfer',
    });
  });
});

describe('decodeCalldata unknown and non-canonical calldata', () => {
  it('reports empty calldata as no call', () => {
    expect(decodeCalldata('0x')).toEqual({ kind: 'none' });
  });

  it('reports an unknown selector', () => {
    expect(decodeCalldata(`0x12345678${'ab'.repeat(2)}`)).toEqual({
      kind: 'unknown',
      selector: '0x12345678',
      reason: 'unknown function selector',
    });
  });

  it('reports calldata shorter than a selector', () => {
    expect(decodeCalldata('0x1234')).toEqual({
      kind: 'unknown',
      selector: undefined,
      reason: 'calldata is shorter than a function selector',
    });
  });

  const nonCanonical: [string, Hex][] = [
    ['truncated arguments', slice(TRANSFER_DATA, 0, size(TRANSFER_DATA) - 1)],
    ['trailing bytes', `${TRANSFER_DATA}00`],
    ['dirty upper bits in an address', `0xa9059cbb${'ff'.repeat(12)}${TRANSFER_DATA.slice(34)}`],
    ['a non-canonical bytes offset', `0x8d80ff0a${'40'.padStart(64, '0')}${'00'.repeat(64)}`],
  ];

  it.each(nonCanonical)('reports %s as unknown, not as the known function', (_name, data) => {
    expect(decodeCalldata(data)).toEqual({
      kind: 'unknown',
      selector: slice(data, 0, 4),
      reason: 'arguments are not a canonical ABI encoding for this selector',
    });
  });
});

describe('decodeCalldata MultiSend', () => {
  it('decodes each inner transaction one level deep, for a verified MultiSend deployment', () => {
    const first = { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA } as const;
    const second = { operation: 1, to: RECIPIENT, value: 1n, data: '0xdeadbeef' } as const;
    expect(decodeCalldata(multiSendData(packMultiSend([first, second])), deployment)).toEqual({
      kind: 'multiSend',
      deployment,
      transactions: [
        {
          transaction: first,
          call: {
            kind: 'function',
            name: 'transfer',
            args: [
              { name: 'to', value: RECIPIENT },
              { name: 'amount', value: TRANSFER_AMOUNT },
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
    const data = multiSendData(packMultiSend([{ operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA }]));
    expect(decodeCalldata(data)).toEqual({
      kind: 'unknown',
      selector: '0x8d80ff0a',
      reason: 'multiSend only runs as the Safe through a DELEGATECALL to a canonical MultiSend',
    });
  });

  it('reports a nested multiSend as unknown, since an inner CALL does not run it as the Safe', () => {
    const nested = multiSendData(packMultiSend([{ operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA }]));
    const outer = multiSendData(packMultiSend([{ operation: 0, to: RECIPIENT, value: 0n, data: nested }]));
    const decoded = decodeCalldata(outer, deployment);
    expect(decoded.kind === 'multiSend' && decoded.transactions[0]?.call).toEqual({
      kind: 'unknown',
      selector: '0x8d80ff0a',
      reason: 'multiSend only runs as the Safe through a DELEGATECALL to a canonical MultiSend',
    });
  });

  it('throws on a malformed packed payload', () => {
    expect(() => decodeCalldata(multiSendData('0x00'), deployment)).toThrow('Malformed MultiSend payload');
  });
});
