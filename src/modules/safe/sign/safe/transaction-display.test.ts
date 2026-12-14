import { faker } from '@faker-js/faker';
import { zeroAddress, type Address } from 'viem';
import { expect, describe, test as it } from 'vitest';
import { heading } from '#src/testing/screen-text.ts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { plainPaint } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { SELECTOR_BYTES, HEX_DUMP_EDGE_BYTES } from '#src/modules/safe/sign/safe/safe.constants.ts';
import { fakeBytes, fakeAddress, fakeSafeTxFixture, fakeMultiSendAddress } from '#src/testing/faker.ts';
import { describeTransaction, renderTransactionReport } from '#src/modules/safe/sign/safe/transaction-display.ts';
import { request, warningsFor, multiSendData, packMultiSend, encodeTestCall } from '#src/testing/safe-tx-fixture.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const signer: Address = fakeAddress();

describe('describeTransaction display', () => {
  it('shows every field of an ERC-20 transfer, the computed hash and the signer, with no warnings', () => {
    const transfer = request(fixture);
    expect(renderTransactionReport(describeTransaction(transfer, signer), plainPaint)).toBe(
      heading(`${EMOJI.transaction} Safe transaction to sign (check every line)`) +
        [
          '  Chain:           1 (Ethereum)',
          `  Safe:            ${fixture.safeAddress} (Safe 1.4.1)`,
          `  Nonce:           ${fixture.nonce}`,
          `  To:              ${fixture.tokenAddress}`,
          '  Value:           0 ETH (0 wei)',
          '  Operation:       CALL',
          '  Data:            68 bytes',
          '  Call:            ERC-20 transfer',
          `    to:            ${fixture.recipient}`,
          `    amount:        ${fixture.transferAmount}`,
          '  safeTxGas:       0',
          '  baseGas:         0',
          '  gasPrice:        0',
          `  gasToken:        ${zeroAddress}`,
          `  refundReceiver:  ${zeroAddress}`,
          `  safeTxHash:      ${transfer.hash}`,
          `  Signer:          ${signer}`,
        ]
          .map((line) => `│ ${line}`)
          .concat([`${EMOJI.success} Warnings: none`, ''])
          .join('\n'),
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
    const payload = packMultiSend([{ operation: 0, to: fixture.recipient, value: 10n ** 18n, data: '0x' }]);
    const { lines } = describeTransaction(
      request(fixture, {
        chainId,
        to: fakeMultiSendAddress(),
        value: '1500000000000000000',
        data: multiSendData(payload),
        operation: 1,
      }),
      signer,
    );
    expect(lines).toContain(`  Chain:           ${chainId} (${name})`);
    expect(lines).toContain(`  Value:           1.5 ${currency} (1500000000000000000 wei)`);
    expect(lines).toContain(
      `    #1:            CALL to ${fixture.recipient}, value 1 ${currency} (1000000000000000000 wei), data 0 bytes`,
    );
  });
});

describe('describeTransaction fields', () => {
  it('shows the value in ETH and wei, and plain value transfers', () => {
    const { lines } = describeTransaction(
      request(fixture, { to: fixture.recipient, value: '1500000000000000000', data: '0x' }),
      signer,
    );
    expect(lines).toContain('  Value:           1.5 ETH (1500000000000000000 wei)');
    expect(lines).toContain('  Operation:       CALL');
    expect(lines).toContain('  Data:            0 bytes');
    expect(lines).toContain('  Call:            none (no calldata)');
  });

  it('shows unknown calldata as the selector plus the full hex, up to twice the edge length', () => {
    const data = `0xdeadbeef${fakeBytes(2 * HEX_DUMP_EDGE_BYTES - SELECTOR_BYTES).toString('hex')}`;
    const { lines } = describeTransaction(request(fixture, { data }), signer);
    expect(lines).toContain('  Call:            unknown (selector 0xdeadbeef): unknown function selector');
    expect(lines).toContain(`  Data (hex):      ${data}`);
  });

  it.each([
    ['one byte', 1],
    ['many bytes', faker.number.int({ min: 2, max: 100_000 })],
  ])('shows only the first and last bytes of unknown calldata %s longer than that', (_, hidden) => {
    const head = fakeBytes(HEX_DUMP_EDGE_BYTES);
    const tail = fakeBytes(HEX_DUMP_EDGE_BYTES);
    const data = bufferToHex(Buffer.concat([head, fakeBytes(hidden), tail]));
    const { lines } = describeTransaction(request(fixture, { data }), signer);
    expect(lines).toContain(
      `  Data (hex):      ${bufferToHex(head)}…${tail.toString('hex')} (${hidden} bytes not shown)`,
    );
  });

  it('shows calldata shorter than a selector as unknown, with its hex', () => {
    const { lines } = describeTransaction(request(fixture, { data: '0x12' }), signer);
    expect(lines).toContain('  Call:            unknown: calldata is shorter than a function selector');
    expect(lines).toContain('  Data (hex):      0x12');
  });
});

describe('describeTransaction warnings', () => {
  it('gives no DELEGATECALL warning for a batch DELEGATECALLed to a canonical MultiSend', () => {
    const payload = packMultiSend([{ operation: 0, to: fixture.tokenAddress, value: 0n, data: fixture.transferData }]);
    expect(
      warningsFor(fixture, { to: fakeMultiSendAddress(), data: multiSendData(payload), operation: 1 }),
    ).toStrictEqual([]);
  });

  it('shows multiSend calldata sent by CALL as unknown, with a warning', () => {
    const data = multiSendData(
      packMultiSend([{ operation: 0, to: fixture.tokenAddress, value: 0n, data: fixture.transferData }]),
    );
    const { lines, warnings } = describeTransaction(request(fixture, { to: fakeMultiSendAddress(), data }), signer);
    expect(lines).toContain(
      '  Call:            unknown (selector 0x8d80ff0a): multiSend only runs as the Safe through a DELEGATECALL to a ' +
        'canonical MultiSend',
    );
    expect(warnings).toStrictEqual([
      'Unknown calldata (selector 0x8d80ff0a): this tool cannot show what the call does',
    ]);
  });

  it('warns when the Safe calls itself', () => {
    expect(warningsFor(fixture, { to: fixture.safeAddress.toLowerCase(), data: '0x' })).toStrictEqual([
      'The transaction calls the Safe itself (a Safe configuration change)',
    ]);
  });
});

describe('describeTransaction Safe configuration warnings', () => {
  it.each([
    ['addOwnerWithThreshold', [fixture.recipient, 2n], 'adds a Safe owner and changes the threshold'],
    ['removeOwner', [fixture.recipient, fixture.recipient, 1n], 'removes a Safe owner and changes the threshold'],
    ['swapOwner', [fixture.recipient, fixture.recipient, fixture.tokenAddress], 'replaces a Safe owner'],
    ['changeThreshold', [1n], 'changes the Safe threshold'],
    [
      'enableModule',
      [fixture.recipient],
      'enables a Safe module, which can execute any transaction without the owners',
    ],
    ['disableModule', [fixture.recipient, fixture.recipient], 'disables a Safe module'],
    ['setGuard', [fixture.recipient], 'sets the Safe guard, which can block every future transaction'],
    [
      'setModuleGuard',
      [fixture.recipient],
      'sets the Safe module guard, which can block or allow every future module transaction',
    ],
    [
      'setFallbackHandler',
      [fixture.recipient],
      'sets the Safe fallback handler, which handles any call the Safe does not know',
    ],
  ])('warns about %s', (name, args, warning) => {
    expect(warningsFor(fixture, { data: encodeTestCall(name, args) })).toStrictEqual([
      `Safe configuration change: ${name} ${warning}`,
    ]);
  });
});

describe('describeTransaction refund and calldata warnings', () => {
  it('warns about a nonzero gasPrice, gasToken and refundReceiver', () => {
    expect(
      warningsFor(fixture, { gasPrice: '1', gasToken: fixture.tokenAddress, refundReceiver: fixture.recipient }),
    ).toStrictEqual([
      'Nonzero gasPrice (1): the Safe pays the executor a gas refund, which can drain funds',
      `Non-zero gasToken ${fixture.tokenAddress}: the gas refund is paid in this token`,
      `Non-zero refundReceiver ${fixture.recipient}: the gas refund goes to this address instead of the executor`,
    ]);
  });

  it('warns about unknown calldata', () => {
    expect(warningsFor(fixture, { data: '0xdeadbeef' })).toStrictEqual([
      'Unknown calldata (selector 0xdeadbeef): this tool cannot show what the call does',
    ]);
    expect(warningsFor(fixture, { data: '0x12' })).toStrictEqual([
      'Unknown calldata (selector none): this tool cannot show what the call does',
    ]);
  });

  it('warns about an approval of 2^128 or more, but not below', () => {
    expect(warningsFor(fixture, { data: encodeTestCall('approve', [fixture.recipient, 2n ** 128n]) })).toStrictEqual([
      `Unlimited/excessive approval: ${fixture.recipient} may spend ${2n ** 128n} units of ${fixture.tokenAddress}`,
    ]);
    expect(
      warningsFor(fixture, { data: encodeTestCall('approve', [fixture.recipient, 2n ** 128n - 1n]) }),
    ).toStrictEqual([]);
  });
});

describe('describeTransaction report', () => {
  it('renders warnings prominently, after the details', () => {
    const text = renderTransactionReport(describeTransaction(request(fixture, { gasPrice: '1' }), signer), plainPaint);
    expect(text).toEndWith(
      `│   Signer:          ${signer}\n` +
        `${EMOJI.alert} WARNING: ` +
        'Nonzero gasPrice (1): the Safe pays the executor a gas refund, which can drain funds\n',
    );
  });
});
