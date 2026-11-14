import { describe, expect, test as it } from 'bun:test';
import { type Hex, encodeFunctionData } from 'viem';
import { decodeCalldata } from './calldata-decoder.ts';
import {
  RECIPIENT,
  SAFE_ADDRESS,
  TOKEN_ADDRESS,
  TRANSFER_DATA,
  multiSendData,
  packMultiSend,
  testAbi,
} from '../testing/safe-tx-fixture.ts';

const owner = RECIPIENT;
const sentinel = '0x0000000000000000000000000000000000000001';

/** Known calls: function, arguments, and the named arguments the decoder must return. */
const KNOWN_CALLS = [
  [
    'transfer',
    [RECIPIENT, 1000n],
    [
      ['to', RECIPIENT],
      ['amount', 1000n],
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
    [SAFE_ADDRESS, RECIPIENT, 5n],
    [
      ['from', SAFE_ADDRESS],
      ['to', RECIPIENT],
      ['amount', 5n],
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
    const data = encodeFunctionData({ abi: testAbi, functionName: name, args } as never);
    expect(decodeCalldata(data)).toEqual({
      kind: 'function',
      name,
      args: expected.map(([argName, value]) => ({ name: argName, value })),
    });
  });

  it('accepts upper-case hex digits in the calldata', () => {
    expect(decodeCalldata(TRANSFER_DATA.toUpperCase().replace('0X', '0x') as Hex)).toMatchObject({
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

  it.each([
    ['truncated arguments', TRANSFER_DATA.slice(0, -2) as Hex],
    ['trailing bytes', `${TRANSFER_DATA}00` as Hex],
    ['dirty upper bits in an address', `0xa9059cbb${'ff'.repeat(12)}${TRANSFER_DATA.slice(34)}` as Hex],
    ['a non-canonical bytes offset', `0x8d80ff0a${'40'.padStart(64, '0')}${'00'.repeat(64)}` as Hex],
  ])('reports %s as unknown, not as the known function', (_name, data) => {
    expect(decodeCalldata(data)).toEqual({
      kind: 'unknown',
      selector: data.slice(0, 10) as Hex,
      reason: 'arguments are not a canonical ABI encoding for this selector',
    });
  });
});

describe('decodeCalldata MultiSend', () => {
  it('decodes each inner transaction one level deep', () => {
    const first = { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA } as const;
    const second = { operation: 1, to: RECIPIENT, value: 1n, data: '0xdeadbeef' } as const;
    expect(decodeCalldata(multiSendData(packMultiSend([first, second])))).toEqual({
      kind: 'multiSend',
      transactions: [
        {
          transaction: first,
          call: {
            kind: 'function',
            name: 'transfer',
            args: [
              { name: 'to', value: RECIPIENT },
              { name: 'amount', value: 1000n },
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

  it('does not decode a nested MultiSend', () => {
    const nested = multiSendData(packMultiSend([{ operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA }]));
    const outer = multiSendData(packMultiSend([{ operation: 1, to: RECIPIENT, value: 0n, data: nested }]));
    const decoded = decodeCalldata(outer);
    expect(decoded.kind === 'multiSend' && decoded.transactions[0]?.call).toEqual({ kind: 'nestedMultiSend' });
  });

  it('throws on a malformed packed payload', () => {
    expect(() => decodeCalldata(multiSendData('0x00'))).toThrow('Malformed MultiSend payload');
  });
});
