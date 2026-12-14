import { zeroAddress, type Address } from 'viem';
import { expect, describe, test as it } from 'vitest';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { describeTransaction } from '#src/modules/safe/sign/safe/transaction-display.ts';
import { fakeAddress, fakeSafeTxFixture, fakeMultiSendAddress } from '#src/testing/faker.ts';
import {
  request,
  warningsFor,
  multiSendData,
  packMultiSend,
  encodeTestCall,
  deploymentLabel,
} from '#src/testing/safe-tx-fixture.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const signer: Address = fakeAddress();

describe('describeTransaction MultiSend display', () => {
  it('lists each inner transaction with its operation, target, value, size and decoded call', () => {
    const payload = packMultiSend([
      { operation: 0, to: fixture.tokenAddress, value: 0n, data: fixture.transferData },
      { operation: 0, to: fixture.recipient, value: 10n ** 18n, data: '0xdeadbeef' },
    ]);
    const to = fakeMultiSendAddress();
    const { lines } = describeTransaction(request(fixture, { to, data: multiSendData(payload), operation: 1 }), signer);
    const label = `MultiSend with 2 transactions (${deploymentLabel(to)})`;
    const start = lines.indexOf(`  Call:            ${label}`);
    expect(lines).toContain('  Operation:       DELEGATECALL');
    expect(lines.slice(start, start + 10)).toStrictEqual([
      `  Call:            ${label}`,
      `    #1:            CALL to ${fixture.tokenAddress}, value 0 ETH (0 wei), data 68 bytes`,
      '      Call:        ERC-20 transfer',
      `        to:        ${fixture.recipient}`,
      `        amount:    ${fixture.transferAmount}`,
      `    #2:            CALL to ${fixture.recipient}, value 1 ETH (1000000000000000000 wei), data 4 bytes`,
      '      Call:        unknown (selector 0xdeadbeef): unknown function selector',
      '      Data (hex):  0xdeadbeef',
      '  safeTxGas:       0',
      '  baseGas:         0',
    ]);
  });

  it('shows an inner target encoded as 0x0 as the Safe address when the MultiSend (1.5.0) substitutes it', () => {
    const payload = packMultiSend([
      { operation: 0, to: zeroAddress, value: 0n, data: encodeTestCall('setModuleGuard', [fixture.recipient]) },
    ]);
    const to = fakeMultiSendAddress(true);
    const { lines } = describeTransaction(request(fixture, { to, data: multiSendData(payload), operation: 1 }), signer);
    expect(lines).toContain(
      `    #1:            CALL to ${fixture.safeAddress} (encoded as 0x0 = the Safe itself), value 0 ETH (0 wei), data 36 bytes`,
    );
    expect(lines).toContain('      Call:        Safe setModuleGuard');
    expect(lines).toContain(`        moduleGuard: ${fixture.recipient}`);
  });

  it('shows an inner target of 0x0 as the zero address when the MultiSend (before 1.5.0) keeps it', () => {
    const payload = packMultiSend([{ operation: 0, to: zeroAddress, value: 1n, data: '0x' }]);
    const to = fakeMultiSendAddress(false);
    const { lines } = describeTransaction(request(fixture, { to, data: multiSendData(payload), operation: 1 }), signer);
    expect(lines).toContain(
      `    #1:            CALL to ${zeroAddress} (the zero address: this MultiSend does not send it to the Safe), ` +
        'value 0.000000000000000001 ETH (1 wei), data 0 bytes',
    );
  });

  it('shows a nested multiSend as unknown calldata', () => {
    const inner = packMultiSend([{ operation: 0, to: fixture.tokenAddress, value: 0n, data: fixture.transferData }]);
    const outer = packMultiSend([{ operation: 0, to: fixture.recipient, value: 0n, data: multiSendData(inner) }]);
    const to = fakeMultiSendAddress();
    const { lines } = describeTransaction(request(fixture, { to, data: multiSendData(outer), operation: 1 }), signer);
    expect(lines).toContain(
      '      Call:        unknown (selector 0x8d80ff0a): multiSend only runs as the Safe through a DELEGATECALL to a ' +
        'canonical MultiSend',
    );
  });
});

describe('describeTransaction MultiSend warnings', () => {
  it('prefixes warnings of inner transactions with their number', () => {
    const payload = packMultiSend([
      { operation: 0, to: fixture.safeAddress, value: 0n, data: encodeTestCall('enableModule', [fixture.recipient]) },
      {
        operation: 0,
        to: fixture.tokenAddress,
        value: 0n,
        data: encodeTestCall('approve', [fixture.recipient, 2n ** 256n - 1n]),
      },
      { operation: 0, to: fixture.tokenAddress, value: 0n, data: '0xdeadbeef' },
      { operation: 0, to: fixture.tokenAddress, value: 0n, data: multiSendData('0x') },
    ]);
    expect(
      warningsFor(fixture, { to: fakeMultiSendAddress(), data: multiSendData(payload), operation: 1 }),
    ).toStrictEqual([
      'MultiSend #1: The transaction calls the Safe itself (a Safe configuration change)',
      'MultiSend #1: Safe configuration change: enableModule enables a Safe module, which can execute any ' +
        'transaction without the owners',
      `MultiSend #2: Unlimited/excessive approval: ${fixture.recipient} may spend ${2n ** 256n - 1n} units of ${fixture.tokenAddress}`,
      'MultiSend #3: Unknown calldata (selector 0xdeadbeef): this tool cannot show what the call does',
      'MultiSend #4: Unknown calldata (selector 0x8d80ff0a): this tool cannot show what the call does',
    ]);
  });

  it('treats an inner target encoded as 0x0 as a call to the Safe itself when the MultiSend (1.5.0) does', () => {
    const payload = packMultiSend([
      { operation: 0, to: zeroAddress, value: 0n, data: encodeTestCall('setModuleGuard', [fixture.recipient]) },
    ]);
    expect(
      warningsFor(fixture, { to: fakeMultiSendAddress(true), data: multiSendData(payload), operation: 1 }),
    ).toStrictEqual([
      'MultiSend #1: The transaction calls the Safe itself (a Safe configuration change)',
      'MultiSend #1: Safe configuration change: setModuleGuard sets the Safe module guard, which can block or allow ' +
        'every future module transaction',
    ]);
  });

  it('does not treat an inner target of 0x0 as the Safe when the MultiSend (before 1.5.0) keeps it', () => {
    const payload = packMultiSend([
      { operation: 0, to: zeroAddress, value: 0n, data: encodeTestCall('setModuleGuard', [fixture.recipient]) },
    ]);
    const warnings = warningsFor(fixture, {
      to: fakeMultiSendAddress(false),
      data: multiSendData(payload),
      operation: 1,
    });
    expect(warnings).not.toContain('MultiSend #1: The transaction calls the Safe itself (a Safe configuration change)');
  });

  it('does not substitute the Safe for a top-level target of 0x0', () => {
    expect(warningsFor(fixture, { to: zeroAddress, data: '0x' })).toStrictEqual([]);
  });
});
