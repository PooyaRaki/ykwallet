import { zeroAddress, type Address } from 'viem';
import { fakeAddress } from '#src/testing/faker.ts';
import { char, escaped } from '#src/testing/unicode.ts';
import { expect, describe, test as it } from 'bun:test';
import { encodeTestCall } from '#src/testing/test-calldata.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import { CODE_POINT as CP } from '#src/testing/testing.constants.ts';
import type { SigningRequest } from '#src/features/sign/safe/safe.types.ts';
import { decodeCalldata } from '#src/features/sign/safe/calldata-decoder.ts';
import { computeSafeTxHash } from '#src/features/sign/safe/safe-transaction.ts';
import { safeTransactionSchema } from '#src/features/sign/safe/safe.schemas.ts';
import { multiSendData, packMultiSend } from '#src/testing/multisend-fixture.ts';
import { describeTransaction, renderTransactionReport } from '#src/features/sign/safe/transaction-display.ts';
import {
  NONCE,
  RECIPIENT,
  SAFE_ADDRESS,
  TOKEN_ADDRESS,
  TRANSFER_DATA,
  TRANSFER_AMOUNT,
} from '#src/testing/safe-tx-fixture.constants.ts';

const signer: Address = fakeAddress();

/**
 * Builds a signing request from fixture overrides.
 *
 * @param {Record<string, unknown>} [overrides] - Fields to replace or add.
 *
 * @returns {SigningRequest} The transaction, its hash and the decoded calldata.
 */
function request(overrides: Record<string, unknown> = {}): SigningRequest {
  const transaction = parseWith(safeTransactionSchema, transactionJson(overrides), 'transaction');
  return { transaction, hash: computeSafeTxHash(transaction), call: decodeCalldata(transaction.data) };
}

/**
 * Lists the warnings for a transaction.
 *
 * @param {Record<string, unknown>} [overrides] - Fields to replace or add.
 *
 * @returns {readonly string[]} The warnings.
 */
function warningsFor(overrides: Record<string, unknown> = {}): readonly string[] {
  return describeTransaction(request(overrides), signer).warnings;
}

describe('describeTransaction display', () => {
  it('shows every field of an ERC-20 transfer, the computed hash and the signer, with no warnings', () => {
    const transfer = request();
    expect(renderTransactionReport(describeTransaction(transfer, signer))).toBe(
      [
        'Safe transaction to sign (check every line):',
        '  Chain:           1 (Ethereum)',
        `  Safe:            ${SAFE_ADDRESS} (Safe 1.4.1)`,
        `  Nonce:           ${NONCE}`,
        `  To:              ${TOKEN_ADDRESS}`,
        '  Value:           0 ETH (0 wei)',
        '  Operation:       CALL',
        '  Data:            68 bytes',
        '  Call:            ERC-20 transfer',
        `    to:            ${RECIPIENT}`,
        `    amount:        ${TRANSFER_AMOUNT}`,
        '  safeTxGas:       0',
        '  baseGas:         0',
        '  gasPrice:        0',
        `  gasToken:        ${zeroAddress}`,
        `  refundReceiver:  ${zeroAddress}`,
        `  safeTxHash:      ${transfer.hash}`,
        `  Signer:          ${signer}`,
        'Warnings: none',
        '',
      ].join('\n'),
    );
  });
});

describe('describeTransaction chain names', () => {
  it.each([
    [1, 'Ethereum', 'ETH'],
    [10, 'Optimism', 'ETH'],
    [56, 'BNB Smart Chain', 'BNB'],
    [100, 'Gnosis', 'xDAI'],
    [137, 'Polygon', 'POL'],
    [8453, 'Base', 'ETH'],
    [42_161, 'Arbitrum One', 'ETH'],
    [11_155_111, 'Sepolia', 'SepoliaETH'],
    [31_337, 'unknown chain', 'native units'],
  ])('names chain %d as %s and its native currency %s', (chainId, name, currency) => {
    const payload = packMultiSend([{ operation: 0, to: RECIPIENT, value: 10n ** 18n, data: '0x' }]);
    const { lines } = describeTransaction(
      request({ chainId, value: '1500000000000000000', data: multiSendData(payload) }),
      signer,
    );
    expect(lines).toContain(`  Chain:           ${chainId} (${name})`);
    expect(lines).toContain(`  Value:           1.5 ${currency} (1500000000000000000 wei)`);
    expect(lines).toContain(
      `    #1:            CALL to ${RECIPIENT}, value 1 ${currency} (1000000000000000000 wei), data 0 bytes`,
    );
  });
});

describe('describeTransaction fields', () => {
  it('shows the value in ETH and wei, plain value transfers and DELEGATECALL', () => {
    const { lines } = describeTransaction(
      request({ to: RECIPIENT, value: '1500000000000000000', data: '0x', operation: 1 }),
      signer,
    );
    expect(lines).toContain('  Value:           1.5 ETH (1500000000000000000 wei)');
    expect(lines).toContain('  Operation:       DELEGATECALL');
    expect(lines).toContain('  Data:            0 bytes');
    expect(lines).toContain('  Call:            none (no calldata)');
  });

  it('shows unknown calldata as the selector plus the full hex', () => {
    const data = `0xdeadbeef${'01'.repeat(100)}`;
    const { lines } = describeTransaction(request({ data }), signer);
    expect(lines).toContain('  Call:            unknown (selector 0xdeadbeef): unknown function selector');
    expect(lines).toContain(`  Data (hex):      ${data}`);
  });

  it('shows calldata shorter than a selector as unknown, with its hex', () => {
    const { lines } = describeTransaction(request({ data: '0x12' }), signer);
    expect(lines).toContain('  Call:            unknown: calldata is shorter than a function selector');
    expect(lines).toContain('  Data (hex):      0x12');
  });
});

describe('describeTransaction MultiSend display', () => {
  it('lists each inner transaction with its operation, target, value, size and decoded call', () => {
    const payload = packMultiSend([
      { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA },
      { operation: 1, to: RECIPIENT, value: 10n ** 18n, data: '0xdeadbeef' },
    ]);
    const { lines } = describeTransaction(request({ data: multiSendData(payload), operation: 1 }), signer);
    const label = 'MultiSend with 2 transactions (target not verified as a canonical MultiSend deployment)';
    const start = lines.indexOf(`  Call:            ${label}`);
    expect(lines.slice(start, start + 10)).toEqual([
      `  Call:            ${label}`,
      `    #1:            CALL to ${TOKEN_ADDRESS}, value 0 ETH (0 wei), data 68 bytes`,
      '      Call:        ERC-20 transfer',
      `        to:        ${RECIPIENT}`,
      `        amount:    ${TRANSFER_AMOUNT}`,
      `    #2:            DELEGATECALL to ${RECIPIENT}, value 1 ETH (1000000000000000000 wei), data 4 bytes`,
      '      Call:        unknown (selector 0xdeadbeef): unknown function selector',
      '      Data (hex):  0xdeadbeef',
      '  safeTxGas:       0',
      '  baseGas:         0',
    ]);
  });

  it('shows an inner target encoded as 0x0 as the Safe address, which MultiSend substitutes for it', () => {
    const payload = packMultiSend([
      { operation: 0, to: zeroAddress, value: 0n, data: encodeTestCall('setModuleGuard', [RECIPIENT]) },
    ]);
    const { lines } = describeTransaction(request({ data: multiSendData(payload), operation: 1 }), signer);
    expect(lines).toContain(
      `    #1:            CALL to ${SAFE_ADDRESS} (encoded as 0x0 = the Safe itself), value 0 ETH (0 wei), data 36 bytes`,
    );
    expect(lines).toContain('      Call:        Safe setModuleGuard');
    expect(lines).toContain(`        moduleGuard: ${RECIPIENT}`);
  });

  it('shows a nested MultiSend raw', () => {
    const nested = multiSendData(packMultiSend([{ operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA }]));
    const outer = packMultiSend([{ operation: 0, to: RECIPIENT, value: 0n, data: nested }]);
    const { lines } = describeTransaction(request({ data: multiSendData(outer) }), signer);
    expect(lines).toContain('      Call:        nested MultiSend (not decoded)');
    expect(lines).toContain(`      Data (hex):  ${nested}`);
  });
});

describe('describeTransaction warnings', () => {
  it('warns about DELEGATECALL', () => {
    expect(warningsFor({ operation: 1, data: '0x' })).toEqual([
      "DELEGATECALL: the target's code runs as the Safe itself and can take full control of it",
    ]);
  });

  it('warns when the Safe calls itself', () => {
    expect(warningsFor({ to: SAFE_ADDRESS.toLowerCase(), data: '0x' })).toEqual([
      'The transaction calls the Safe itself (a Safe configuration change)',
    ]);
  });
});

describe('describeTransaction Safe configuration warnings', () => {
  it.each([
    ['addOwnerWithThreshold', [RECIPIENT, 2n], 'adds a Safe owner and changes the threshold'],
    ['removeOwner', [RECIPIENT, RECIPIENT, 1n], 'removes a Safe owner and changes the threshold'],
    ['swapOwner', [RECIPIENT, RECIPIENT, TOKEN_ADDRESS], 'replaces a Safe owner'],
    ['changeThreshold', [1n], 'changes the Safe threshold'],
    ['enableModule', [RECIPIENT], 'enables a Safe module, which can execute any transaction without the owners'],
    ['disableModule', [RECIPIENT, RECIPIENT], 'disables a Safe module'],
    ['setGuard', [RECIPIENT], 'sets the Safe guard, which can block every future transaction'],
    [
      'setModuleGuard',
      [RECIPIENT],
      'sets the Safe module guard, which can block or allow every future module transaction',
    ],
    [
      'setFallbackHandler',
      [RECIPIENT],
      'sets the Safe fallback handler, which handles any call the Safe does not know',
    ],
  ])('warns about %s', (name, args, warning) => {
    expect(warningsFor({ data: encodeTestCall(name, args) })).toEqual([
      `Safe configuration change: ${name} ${warning}`,
    ]);
  });
});

describe('describeTransaction refund and calldata warnings', () => {
  it('warns about a nonzero gasPrice, gasToken and refundReceiver', () => {
    expect(warningsFor({ gasPrice: '1', gasToken: TOKEN_ADDRESS, refundReceiver: RECIPIENT })).toEqual([
      'Nonzero gasPrice (1): the Safe pays the executor a gas refund, which can drain funds',
      `Non-zero gasToken ${TOKEN_ADDRESS}: the gas refund is paid in this token`,
      `Non-zero refundReceiver ${RECIPIENT}: the gas refund goes to this address instead of the executor`,
    ]);
  });

  it('warns about unknown calldata', () => {
    expect(warningsFor({ data: '0xdeadbeef' })).toEqual([
      'Unknown calldata (selector 0xdeadbeef): this tool cannot show what the call does',
    ]);
    expect(warningsFor({ data: '0x12' })).toEqual([
      'Unknown calldata (selector none): this tool cannot show what the call does',
    ]);
  });

  it('warns about an approval of 2^128 or more, but not below', () => {
    expect(warningsFor({ data: encodeTestCall('approve', [RECIPIENT, 2n ** 128n]) })).toEqual([
      `Unlimited/excessive approval: ${RECIPIENT} may spend ${2n ** 128n} units of ${TOKEN_ADDRESS}`,
    ]);
    expect(warningsFor({ data: encodeTestCall('approve', [RECIPIENT, 2n ** 128n - 1n]) })).toEqual([]);
  });
});

describe('describeTransaction MultiSend warnings', () => {
  it('prefixes warnings of inner transactions with their number', () => {
    const payload = packMultiSend([
      { operation: 1, to: RECIPIENT, value: 0n, data: '0x' },
      { operation: 0, to: SAFE_ADDRESS, value: 0n, data: encodeTestCall('enableModule', [RECIPIENT]) },
      { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: encodeTestCall('approve', [RECIPIENT, 2n ** 256n - 1n]) },
      { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: '0xdeadbeef' },
      { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: multiSendData('0x') },
    ]);
    expect(warningsFor({ data: multiSendData(payload), operation: 1 })).toEqual([
      "DELEGATECALL: the target's code runs as the Safe itself and can take full control of it",
      "MultiSend #1: DELEGATECALL: the target's code runs as the Safe itself and can take full control of it",
      'MultiSend #2: The transaction calls the Safe itself (a Safe configuration change)',
      'MultiSend #2: Safe configuration change: enableModule enables a Safe module, which can execute any ' +
        'transaction without the owners',
      `MultiSend #3: Unlimited/excessive approval: ${RECIPIENT} may spend ${2n ** 256n - 1n} units of ${TOKEN_ADDRESS}`,
      'MultiSend #4: Unknown calldata (selector 0xdeadbeef): this tool cannot show what the call does',
      'MultiSend #5: Nested MultiSend not decoded: its transactions are shown as raw hex only',
    ]);
  });

  it('treats an inner target encoded as 0x0 as a call to the Safe itself', () => {
    const payload = packMultiSend([
      { operation: 0, to: zeroAddress, value: 0n, data: encodeTestCall('setModuleGuard', [RECIPIENT]) },
    ]);
    expect(warningsFor({ data: multiSendData(payload), operation: 1 })).toEqual([
      "DELEGATECALL: the target's code runs as the Safe itself and can take full control of it",
      'MultiSend #1: The transaction calls the Safe itself (a Safe configuration change)',
      'MultiSend #1: Safe configuration change: setModuleGuard sets the Safe module guard, which can block or allow ' +
        'every future module transaction',
    ]);
  });

  it('does not substitute the Safe for a top-level target of 0x0', () => {
    expect(warningsFor({ to: zeroAddress, data: '0x' })).toEqual([]);
  });

  it('renders warnings prominently, after the details', () => {
    const text = renderTransactionReport(describeTransaction(request({ operation: 1, data: '0x' }), signer));
    expect(text).toEndWith(
      `  Signer:          ${signer}\n` +
        "!!! WARNING: DELEGATECALL: the target's code runs as the Safe itself and can take full control of it\n",
    );
  });

  it('makes every rendered line printable', () => {
    const text = renderTransactionReport({
      lines: [`a${char(CP.ESC)}b`],
      warnings: [`c${char(CP.RIGHT_TO_LEFT_OVERRIDE)}d`],
    });
    expect(text).toBe(`a${escaped(CP.ESC)}b\n!!! WARNING: c${escaped(CP.RIGHT_TO_LEFT_OVERRIDE)}d\n`);
  });
});
