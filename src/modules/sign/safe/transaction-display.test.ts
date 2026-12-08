import { faker } from '@faker-js/faker';
import { zeroAddress, type Address } from 'viem';
import { expect, describe, test as it } from 'vitest';
import { heading } from '#src/testing/screen-text.ts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { plainPaint } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/style.constants.ts';
import { encodeTestCall } from '#src/testing/test-calldata.ts';
import { request, warningsFor } from '#src/testing/signing-request.ts';
import { multiSendData, packMultiSend } from '#src/testing/multisend-fixture.ts';
import { fakeBytes, fakeAddress, fakeMultiSendAddress } from '#src/testing/faker.ts';
import { SELECTOR_BYTES, HEX_DUMP_EDGE_BYTES } from '#src/modules/sign/safe/safe.constants.ts';
import { describeTransaction, renderTransactionReport } from '#src/modules/sign/safe/transaction-display.ts';
import {
  NONCE,
  RECIPIENT,
  SAFE_ADDRESS,
  TOKEN_ADDRESS,
  TRANSFER_DATA,
  TRANSFER_AMOUNT,
} from '#src/testing/safe-tx-fixture.constants.ts';

const signer: Address = fakeAddress();

describe('describeTransaction display', () => {
  it('shows every field of an ERC-20 transfer, the computed hash and the signer, with no warnings', () => {
    const transfer = request();
    expect(renderTransactionReport(describeTransaction(transfer, signer), plainPaint)).toBe(
      heading(`${EMOJI.transaction} Safe transaction to sign (check every line)`) +
        [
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
    const payload = packMultiSend([{ operation: 0, to: RECIPIENT, value: 10n ** 18n, data: '0x' }]);
    const { lines } = describeTransaction(
      request({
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
      `    #1:            CALL to ${RECIPIENT}, value 1 ${currency} (1000000000000000000 wei), data 0 bytes`,
    );
  });
});

describe('describeTransaction fields', () => {
  it('shows the value in ETH and wei, and plain value transfers', () => {
    const { lines } = describeTransaction(request({ to: RECIPIENT, value: '1500000000000000000', data: '0x' }), signer);
    expect(lines).toContain('  Value:           1.5 ETH (1500000000000000000 wei)');
    expect(lines).toContain('  Operation:       CALL');
    expect(lines).toContain('  Data:            0 bytes');
    expect(lines).toContain('  Call:            none (no calldata)');
  });

  it('shows unknown calldata as the selector plus the full hex, up to twice the edge length', () => {
    const data = `0xdeadbeef${fakeBytes(2 * HEX_DUMP_EDGE_BYTES - SELECTOR_BYTES).toString('hex')}`;
    const { lines } = describeTransaction(request({ data }), signer);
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
    const { lines } = describeTransaction(request({ data }), signer);
    expect(lines).toContain(
      `  Data (hex):      ${bufferToHex(head)}…${tail.toString('hex')} (${hidden} bytes not shown)`,
    );
  });

  it('shows calldata shorter than a selector as unknown, with its hex', () => {
    const { lines } = describeTransaction(request({ data: '0x12' }), signer);
    expect(lines).toContain('  Call:            unknown: calldata is shorter than a function selector');
    expect(lines).toContain('  Data (hex):      0x12');
  });
});

describe('describeTransaction warnings', () => {
  it('gives no DELEGATECALL warning for a batch DELEGATECALLed to a canonical MultiSend', () => {
    const payload = packMultiSend([{ operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA }]);
    expect(warningsFor({ to: fakeMultiSendAddress(), data: multiSendData(payload), operation: 1 })).toEqual([]);
  });

  it('shows multiSend calldata sent by CALL as unknown, with a warning', () => {
    const data = multiSendData(packMultiSend([{ operation: 0, to: TOKEN_ADDRESS, value: 0n, data: TRANSFER_DATA }]));
    const { lines, warnings } = describeTransaction(request({ to: fakeMultiSendAddress(), data }), signer);
    expect(lines).toContain(
      '  Call:            unknown (selector 0x8d80ff0a): multiSend only runs as the Safe through a DELEGATECALL to a ' +
        'canonical MultiSend',
    );
    expect(warnings).toEqual(['Unknown calldata (selector 0x8d80ff0a): this tool cannot show what the call does']);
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

describe('describeTransaction report', () => {
  it('renders warnings prominently, after the details', () => {
    const text = renderTransactionReport(describeTransaction(request({ gasPrice: '1' }), signer), plainPaint);
    expect(text).toEndWith(
      `│   Signer:          ${signer}\n` +
        `${EMOJI.alert} WARNING: ` +
        'Nonzero gasPrice (1): the Safe pays the executor a gas refund, which can drain funds\n',
    );
  });
});
