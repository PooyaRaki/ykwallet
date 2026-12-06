import { zeroAddress, type Address } from 'viem';
import { expect, describe, test as it } from 'vitest';
import { encodeTestCall } from '#src/testing/test-calldata.ts';
import { fakeAddress, fakeMultiSendAddress } from '#src/testing/faker.ts';
import { multiSendData, packMultiSend } from '#src/testing/multisend-fixture.ts';
import { describeTransaction } from '#src/features/sign/safe/transaction-display.ts';
import { request, warningsFor, deploymentLabel } from '#src/testing/signing-request.ts';
import {
  RECIPIENT,
  SAFE_ADDRESS,
  TOKEN_ADDRESS,
  TRANSFER_DATA,
  TRANSFER_AMOUNT,
} from '#src/testing/safe-tx-fixture.constants.ts';

const signer: Address = fakeAddress();

describe('describeTransaction MultiSend display', () => {
  it('lists each inner transaction with its operation, target, value, size and decoded call', () => {
    const payload = packMultiSend([
      { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA },
      { operation: 0, to: RECIPIENT, value: 10n ** 18n, data: '0xdeadbeef' },
    ]);
    const to = fakeMultiSendAddress();
    const { lines } = describeTransaction(request({ to, data: multiSendData(payload), operation: 1 }), signer);
    const label = `MultiSend with 2 transactions (${deploymentLabel(to)})`;
    const start = lines.indexOf(`  Call:            ${label}`);
    expect(lines).toContain('  Operation:       DELEGATECALL');
    expect(lines.slice(start, start + 10)).toEqual([
      `  Call:            ${label}`,
      `    #1:            CALL to ${TOKEN_ADDRESS}, value 0 ETH (0 wei), data 68 bytes`,
      '      Call:        ERC-20 transfer',
      `        to:        ${RECIPIENT}`,
      `        amount:    ${TRANSFER_AMOUNT}`,
      `    #2:            CALL to ${RECIPIENT}, value 1 ETH (1000000000000000000 wei), data 4 bytes`,
      '      Call:        unknown (selector 0xdeadbeef): unknown function selector',
      '      Data (hex):  0xdeadbeef',
      '  safeTxGas:       0',
      '  baseGas:         0',
    ]);
  });

  it('shows an inner target encoded as 0x0 as the Safe address when the MultiSend (1.5.0) substitutes it', () => {
    const payload = packMultiSend([
      { operation: 0, to: zeroAddress, value: 0n, data: encodeTestCall('setModuleGuard', [RECIPIENT]) },
    ]);
    const to = fakeMultiSendAddress(true);
    const { lines } = describeTransaction(request({ to, data: multiSendData(payload), operation: 1 }), signer);
    expect(lines).toContain(
      `    #1:            CALL to ${SAFE_ADDRESS} (encoded as 0x0 = the Safe itself), value 0 ETH (0 wei), data 36 bytes`,
    );
    expect(lines).toContain('      Call:        Safe setModuleGuard');
    expect(lines).toContain(`        moduleGuard: ${RECIPIENT}`);
  });

  it('shows an inner target of 0x0 as the zero address when the MultiSend (before 1.5.0) keeps it', () => {
    const payload = packMultiSend([{ operation: 0, to: zeroAddress, value: 1n, data: '0x' }]);
    const to = fakeMultiSendAddress(false);
    const { lines } = describeTransaction(request({ to, data: multiSendData(payload), operation: 1 }), signer);
    expect(lines).toContain(
      `    #1:            CALL to ${zeroAddress} (the zero address: this MultiSend does not send it to the Safe), ` +
        'value 0.000000000000000001 ETH (1 wei), data 0 bytes',
    );
  });

  it('shows a nested multiSend as unknown calldata', () => {
    const nested = multiSendData(packMultiSend([{ operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA }]));
    const outer = packMultiSend([{ operation: 0, to: RECIPIENT, value: 0n, data: nested }]);
    const to = fakeMultiSendAddress();
    const { lines } = describeTransaction(request({ to, data: multiSendData(outer), operation: 1 }), signer);
    expect(lines).toContain(
      '      Call:        unknown (selector 0x8d80ff0a): multiSend only runs as the Safe through a DELEGATECALL to a ' +
        'canonical MultiSend',
    );
  });
});

describe('describeTransaction MultiSend warnings', () => {
  it('prefixes warnings of inner transactions with their number', () => {
    const payload = packMultiSend([
      { operation: 0, to: SAFE_ADDRESS, value: 0n, data: encodeTestCall('enableModule', [RECIPIENT]) },
      { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: encodeTestCall('approve', [RECIPIENT, 2n ** 256n - 1n]) },
      { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: '0xdeadbeef' },
      { operation: 0, to: TOKEN_ADDRESS, value: 0n, data: multiSendData('0x') },
    ]);
    expect(warningsFor({ to: fakeMultiSendAddress(), data: multiSendData(payload), operation: 1 })).toEqual([
      'MultiSend #1: The transaction calls the Safe itself (a Safe configuration change)',
      'MultiSend #1: Safe configuration change: enableModule enables a Safe module, which can execute any ' +
        'transaction without the owners',
      `MultiSend #2: Unlimited/excessive approval: ${RECIPIENT} may spend ${2n ** 256n - 1n} units of ${TOKEN_ADDRESS}`,
      'MultiSend #3: Unknown calldata (selector 0xdeadbeef): this tool cannot show what the call does',
      'MultiSend #4: Unknown calldata (selector 0x8d80ff0a): this tool cannot show what the call does',
    ]);
  });

  it('treats an inner target encoded as 0x0 as a call to the Safe itself when the MultiSend (1.5.0) does', () => {
    const payload = packMultiSend([
      { operation: 0, to: zeroAddress, value: 0n, data: encodeTestCall('setModuleGuard', [RECIPIENT]) },
    ]);
    expect(warningsFor({ to: fakeMultiSendAddress(true), data: multiSendData(payload), operation: 1 })).toEqual([
      'MultiSend #1: The transaction calls the Safe itself (a Safe configuration change)',
      'MultiSend #1: Safe configuration change: setModuleGuard sets the Safe module guard, which can block or allow ' +
        'every future module transaction',
    ]);
  });

  it('does not treat an inner target of 0x0 as the Safe when the MultiSend (before 1.5.0) keeps it', () => {
    const payload = packMultiSend([
      { operation: 0, to: zeroAddress, value: 0n, data: encodeTestCall('setModuleGuard', [RECIPIENT]) },
    ]);
    const warnings = warningsFor({ to: fakeMultiSendAddress(false), data: multiSendData(payload), operation: 1 });
    expect(warnings).not.toContain('MultiSend #1: The transaction calls the Safe itself (a Safe configuration change)');
  });

  it('does not substitute the Safe for a top-level target of 0x0', () => {
    expect(warningsFor({ to: zeroAddress, data: '0x' })).toEqual([]);
  });
});
