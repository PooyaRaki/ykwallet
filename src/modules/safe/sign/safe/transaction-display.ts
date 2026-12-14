import { toPrintable } from '#src/shared/text/printable.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { Paint } from '#src/core/terminal/terminal.types.ts';
import { emojiTitle, sectionHeading } from '#src/core/terminal/layout.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/sign/safe/safe.messages.ts';
import { HEX_CHARS_PER_BYTE } from '#src/shared/encoding/encoding.constants.ts';
import { size, slice, type Hex, formatEther, zeroAddress, type Address, isAddressEqual } from 'viem';
import type {
  CallSite,
  DecodedCall,
  DisplayContext,
  SigningRequest,
  TransactionReport,
  MultiSendDeployment,
  MultiSendTransaction,
} from '#src/modules/safe/sign/safe/safe.types.ts';
import {
  CHAIN_NAMES,
  FIELD_PARTS,
  NEST_INDENT,
  REVIEW_RAIL,
  FIELD_INDENT,
  VALUE_COLUMN,
  FUNCTION_LABELS,
  OPERATION_NAMES,
  NATIVE_CURRENCIES,
  HEX_DUMP_EDGE_BYTES,
  UNLIMITED_APPROVAL_THRESHOLD,
} from '#src/modules/safe/sign/safe/safe.constants.ts';

/**
 * Formats one `label: value` line with the value aligned, and at least one space after a long label.
 *
 * @param {number} indent - Leading spaces.
 * @param {string} label - The field name, without the colon.
 * @param {string} value - The field value.
 *
 * @returns {string} The formatted line, without a newline.
 */
function field(indent: number, label: string, value: string): string {
  const labelCell = `${label}:`.padEnd(VALUE_COLUMN - indent - 1);
  return `${' '.repeat(indent)}${labelCell} ${value}`;
}

/**
 * Resolves the target of a MultiSend inner transaction: the 1.5.0 MultiSend contracts replace a zero `to` with
 * `address()`, which under the DELEGATECALL is the Safe; older ones call the zero address as it is.
 *
 * @param {MultiSendTransaction} transaction - The inner transaction.
 * @param {Address} safeAddress - The Safe that runs the MultiSend.
 * @param {MultiSendDeployment} deployment - The MultiSend that runs the batch.
 *
 * @returns {{ readonly to: Address; readonly encodedAsZero: boolean }} The real target, and whether `to` was zero.
 */
function innerTarget(
  transaction: MultiSendTransaction,
  safeAddress: Address,
  deployment: MultiSendDeployment,
): { readonly to: Address; readonly encodedAsZero: boolean } {
  const encodedAsZero = isAddressEqual(transaction.to, zeroAddress);
  return { to: encodedAsZero && deployment.defaultsZeroToSelf ? safeAddress : transaction.to, encodedAsZero };
}

/**
 * Formats a wei amount in whole units of the chain's native currency and in wei.
 *
 * @param {bigint} wei - The amount in wei.
 * @param {string} currency - The native currency symbol, e.g. `ETH`.
 *
 * @returns {string} E.g. `1.5 ETH (1500000000000000000 wei)`.
 */
function formatValue(wei: bigint, currency: string): string {
  return `${formatEther(wei)} ${currency} (${wei} wei)`;
}

/**
 * Formats undecoded calldata for the review. Past twice {@link HEX_DUMP_EDGE_BYTES} only its first and last bytes are
 * shown, so a huge payload cannot scroll the other fields off the screen; the safeTxHash still covers every byte.
 *
 * @param {Hex} data - The raw calldata.
 *
 * @returns {string} The whole hex, or `0x<first bytes>…<last bytes> (N bytes not shown)`.
 */
function hexDump(data: Hex): string {
  const hidden = size(data) - 2 * HEX_DUMP_EDGE_BYTES;
  if (hidden <= 0) {
    return data;
  }
  const tailDigits = data.slice(-HEX_DUMP_EDGE_BYTES * HEX_CHARS_PER_BYTE);
  return `${slice(data, 0, HEX_DUMP_EDGE_BYTES)}…${tailDigits} (${SAFE_MESSAGES.bytesNotShown(hidden)})`;
}

/**
 * Describes the target of a MultiSend inner transaction.
 *
 * @param {MultiSendTransaction} transaction - The inner transaction.
 * @param {Address} safeAddress - The Safe that runs the MultiSend.
 * @param {MultiSendDeployment} deployment - The MultiSend that runs the batch.
 *
 * @returns {string} The target address, with a note when `to` is zero: the Safe (1.5.0) or the zero address itself.
 */
function innerTargetLabel(
  transaction: MultiSendTransaction,
  safeAddress: Address,
  deployment: MultiSendDeployment,
): string {
  const { to, encodedAsZero } = innerTarget(transaction, safeAddress, deployment);
  if (!encodedAsZero) {
    return to;
  }
  return `${to} ${deployment.defaultsZeroToSelf ? SAFE_MESSAGES.selfTargetNote : SAFE_MESSAGES.zeroTargetNote}`;
}

/**
 * Describes decoded calldata.
 *
 * @param {DecodedCall} call - The decoded calldata.
 * @param {Hex} data - The raw calldata, shown when it cannot be decoded.
 * @param {number} indent - Leading spaces of the first line.
 * @param {DisplayContext} context - The native currency and the Safe address.
 *
 * @returns {string[]} The report lines.
 */
function callLines(call: DecodedCall, data: Hex, indent: number, context: DisplayContext): string[] {
  const { currency, safeAddress } = context;
  switch (call.kind) {
    case 'none':
      return [field(indent, SAFE_MESSAGES.field.call, SAFE_MESSAGES.noCall)];
    case 'function':
      return [
        field(indent, SAFE_MESSAGES.field.call, FUNCTION_LABELS.get(call.name) ?? call.name),
        ...call.args.map((argument) => field(indent + NEST_INDENT, argument.name, String(argument.value))),
      ];
    case 'multiSend':
      return [
        field(
          indent,
          SAFE_MESSAGES.field.call,
          SAFE_MESSAGES.multiSendCall(call.transactions.length, call.deployment.label),
        ),
        ...call.transactions.flatMap(({ transaction, call: inner }, index) => [
          field(
            indent + NEST_INDENT,
            `#${index + 1}`,
            SAFE_MESSAGES.innerTransaction(
              OPERATION_NAMES[transaction.operation],
              innerTargetLabel(transaction, safeAddress, call.deployment),
              formatValue(transaction.value, currency),
              size(transaction.data),
            ),
          ),
          ...callLines(inner, transaction.data, indent + 2 * NEST_INDENT, context),
        ]),
      ];
    default: {
      const selector = call.selector === undefined ? '' : SAFE_MESSAGES.selectorNote(call.selector);
      return [
        field(indent, SAFE_MESSAGES.field.call, SAFE_MESSAGES.unknownCall(selector, call.reason)),
        field(indent, SAFE_MESSAGES.field.dataHex, hexDump(data)),
      ];
    }
  }
}

/**
 * Lists the risks of a decoded call itself.
 *
 * @param {CallSite} site - The call's operation, target, data and decoded calldata.
 * @param {Address} safeAddress - The Safe that signs.
 *
 * @returns {string[]} The warnings, possibly none.
 */
function decodedCallWarnings(site: CallSite, safeAddress: Address): string[] {
  const { call } = site;
  switch (call.kind) {
    case 'function': {
      const configChange = SAFE_MESSAGES.configChange.get(call.name);
      if (configChange !== undefined) {
        return [SAFE_MESSAGES.configChangeWarning(call.name, configChange)];
      }
      const [spender, amount] = call.args;
      const value = amount?.value;
      if (call.name === 'approve' && typeof value === 'bigint' && value >= UNLIMITED_APPROVAL_THRESHOLD) {
        return [SAFE_MESSAGES.unlimitedApproval(String(spender?.value), value, site.to)];
      }
      return [];
    }
    case 'multiSend':
      return call.transactions.flatMap(({ transaction, call: inner }, index) =>
        callWarnings(
          { ...transaction, to: innerTarget(transaction, safeAddress, call.deployment).to, call: inner },
          safeAddress,
        ).map((warning) => SAFE_MESSAGES.innerWarning(index + 1, warning)),
      );
    case 'unknown':
      return [SAFE_MESSAGES.unknownCalldata(call.selector ?? SAFE_MESSAGES.noSelector)];
    default:
      return [];
  }
}

/**
 * Lists the risks of a call: a call to the Safe itself, and those of its decoded calldata. A DELEGATECALL needs no
 * warning here: {@link assertDelegateCallAllowed} lets through only a published MultiSend running plain calls, and
 * those calls are listed and checked one by one.
 *
 * @param {CallSite} site - The call's operation, target, data and decoded calldata.
 * @param {Address} safeAddress - The Safe that signs.
 *
 * @returns {string[]} The warnings, possibly none.
 */
function callWarnings(site: CallSite, safeAddress: Address): string[] {
  const selfCall = isAddressEqual(site.to, safeAddress) ? [SAFE_MESSAGES.selfCall] : [];
  return [...selfCall, ...decodedCallWarnings(site, safeAddress)];
}

/**
 * Lists the gas refund risks: a refund paid by the Safe can drain it.
 *
 * @param {SigningRequest} request - The request whose transaction is checked.
 *
 * @returns {string[]} The warnings, possibly none.
 */
function refundWarnings({ transaction }: SigningRequest): string[] {
  const warnings: string[] = [];
  if (transaction.gasPrice !== 0n) {
    warnings.push(SAFE_MESSAGES.gasPriceWarning(transaction.gasPrice));
  }
  if (!isAddressEqual(transaction.gasToken, zeroAddress)) {
    warnings.push(SAFE_MESSAGES.gasTokenWarning(transaction.gasToken));
  }
  if (!isAddressEqual(transaction.refundReceiver, zeroAddress)) {
    warnings.push(SAFE_MESSAGES.refundReceiverWarning(transaction.refundReceiver));
  }
  return warnings;
}

/**
 * Paints one printable review line: its label dimmed, its value highlighted, the value text itself unchanged.
 *
 * @param {string} line - A `label: value` line, already made printable.
 * @param {Paint} paint - Colours the label and the value.
 *
 * @returns {string} The line behind the review rail.
 */
function reviewLine(line: string, paint: Paint): string {
  const { label, value } = FIELD_PARTS.exec(line)?.groups ?? {};
  const body = label === undefined || value === undefined ? line : `${paint(label, 'muted')}${paint(value, 'value')}`;
  return `${paint(REVIEW_RAIL, 'muted')}${body}`;
}

/**
 * Describes what is about to be signed: every transaction field, the decoded calldata (MultiSend inner transactions
 * one level deep), the locally computed safeTxHash and the signer, plus the warnings.
 *
 * @param {SigningRequest} request - The transaction, its hash and the decoded calldata.
 * @param {Address} signer - The address of the selected key.
 *
 * @returns {TransactionReport} The detail lines and the warnings, not yet made printable.
 */
export function describeTransaction(request: SigningRequest, signer: Address): TransactionReport {
  const { transaction, hash, call } = request;
  const chainName = CHAIN_NAMES.get(transaction.chainId) ?? SAFE_MESSAGES.unknownChain;
  const currency = NATIVE_CURRENCIES.get(transaction.chainId) ?? SAFE_MESSAGES.unknownCurrency;
  const lines = [
    field(FIELD_INDENT, SAFE_MESSAGES.field.chain, `${transaction.chainId} (${chainName})`),
    field(
      FIELD_INDENT,
      SAFE_MESSAGES.field.safe,
      `${transaction.safeAddress} (${SAFE_MESSAGES.safeVersion(transaction.safeVersion)})`,
    ),
    field(FIELD_INDENT, SAFE_MESSAGES.field.nonce, String(transaction.nonce)),
    field(FIELD_INDENT, SAFE_MESSAGES.field.to, transaction.to),
    field(FIELD_INDENT, SAFE_MESSAGES.field.value, formatValue(transaction.value, currency)),
    field(FIELD_INDENT, SAFE_MESSAGES.field.operation, OPERATION_NAMES[transaction.operation]),
    field(FIELD_INDENT, SAFE_MESSAGES.field.data, SAFE_MESSAGES.byteCount(size(transaction.data))),
    ...callLines(call, transaction.data, FIELD_INDENT, { currency, safeAddress: transaction.safeAddress }),
    field(FIELD_INDENT, 'safeTxGas', String(transaction.safeTxGas)),
    field(FIELD_INDENT, 'baseGas', String(transaction.baseGas)),
    field(FIELD_INDENT, 'gasPrice', String(transaction.gasPrice)),
    field(FIELD_INDENT, 'gasToken', transaction.gasToken),
    field(FIELD_INDENT, 'refundReceiver', transaction.refundReceiver),
    field(FIELD_INDENT, 'safeTxHash', hash),
    field(FIELD_INDENT, SAFE_MESSAGES.field.signer, signer),
  ];
  const site = { operation: transaction.operation, to: transaction.to, data: transaction.data, call };
  return { lines, warnings: [...callWarnings(site, transaction.safeAddress), ...refundWarnings(request)] };
}

/**
 * Renders a report for the terminal: a heading, the details behind a rail, then each warning on its own prominent
 * line. Every line is made printable before it is painted, so nothing in the file can inject terminal escape
 * sequences.
 *
 * @param {TransactionReport} report - The detail lines and the warnings.
 * @param {Paint} paint - Colours the heading, labels, values and warnings.
 *
 * @returns {string} The text to print, ending with a newline.
 */
export function renderTransactionReport(report: TransactionReport, paint: Paint): string {
  const details = report.lines.map((line) => reviewLine(toPrintable(line), paint));
  const warnings =
    report.warnings.length === 0
      ? [paint(emojiTitle(EMOJI.success, SAFE_MESSAGES.noWarnings), 'success')]
      : report.warnings.map((warning) =>
          paint(`${EMOJI.alert} ${SAFE_MESSAGES.warningPrefix}${toPrintable(warning)}`, 'danger'),
        );
  return `${sectionHeading(emojiTitle(EMOJI.transaction, SAFE_MESSAGES.transactionTitle), paint)}${[...details, ...warnings].join('\n')}\n`;
}
