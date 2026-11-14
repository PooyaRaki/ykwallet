import { type Address, type Hex, formatEther, isAddressEqual, size, zeroAddress } from 'viem';
import { toPrintable } from '../utils/printable.ts';
import type {
  DecodedCall,
  MultiSendTransaction,
  SafeOperation,
  SigningRequest,
  TransactionReport,
} from '../types/safe.types.ts';
import {
  CHAIN_NAMES,
  FUNCTION_LABELS,
  MULTISEND_SELF_TARGET_NOTE,
  MULTISEND_UNVERIFIED_NOTE,
  NATIVE_CURRENCIES,
  OPERATION,
  OPERATION_NAMES,
  SAFE_CONFIG_WARNINGS,
  UNKNOWN_CHAIN_NAME,
  UNKNOWN_NATIVE_CURRENCY,
  UNLIMITED_APPROVAL_THRESHOLD,
} from './safe.constants.ts';

/** One call to describe: the Safe transaction itself or a MultiSend inner transaction. */
interface CallSite {
  readonly operation: SafeOperation;
  readonly to: Address;
  readonly data: Hex;
  readonly call: DecodedCall;
}

/** Column where field values start. */
const VALUE_COLUMN = 19;
/** Indentation of top-level fields. */
const FIELD_INDENT = 2;
/** Extra indentation per nesting level. */
const NEST_INDENT = 2;
/** Prefix of each rendered warning. */
const WARNING_PREFIX = '!!! WARNING: ';

/**
 * Formats one `label: value` line with the value aligned, and at least one space after a long label.
 *
 * @param indent - Leading spaces.
 * @param label - Field name.
 * @param value - Field value.
 * @returns The line.
 */
function field(indent: number, label: string, value: string): string {
  return `${' '.repeat(indent)}${`${label}:`.padEnd(VALUE_COLUMN - indent - 1)} ${value}`;
}

/**
 * Resolves the target of a MultiSend inner transaction: the canonical MultiSend contracts (1.4.1 and later) replace
 * a zero `to` with `address()`, which under the DELEGATECALL is the Safe.
 *
 * @param transaction - Inner transaction.
 * @param safeAddress - The Safe.
 * @returns The address actually called, and whether it was encoded as zero.
 */
function innerTarget(
  transaction: MultiSendTransaction,
  safeAddress: Address,
): { readonly to: Address; readonly encodedAsZero: boolean } {
  const encodedAsZero = isAddressEqual(transaction.to, zeroAddress);
  return { to: encodedAsZero ? safeAddress : transaction.to, encodedAsZero };
}

/**
 * Formats a wei amount in whole units of the chain's native currency and in wei.
 *
 * @param wei - Amount.
 * @param currency - Native currency symbol, or "native units" for an unknown chain.
 * @returns E.g. `1.5 ETH (1500000000000000000 wei)`.
 */
function formatValue(wei: bigint, currency: string): string {
  return `${formatEther(wei)} ${currency} (${wei} wei)`;
}

/**
 * Names an operation.
 *
 * @param operation - 0 or 1.
 * @returns CALL or DELEGATECALL.
 */
function operationName(operation: SafeOperation): string {
  return OPERATION_NAMES.get(operation) as string;
}

/** What {@link callLines} needs to know about the outer transaction. */
interface DisplayContext {
  /** Native currency symbol for inner transaction values. */
  readonly currency: string;
  /** The Safe, shown for inner targets encoded as 0x0. */
  readonly safeAddress: Address;
}

/**
 * Describes the target of a MultiSend inner transaction.
 *
 * @param transaction - Inner transaction.
 * @param safeAddress - The Safe.
 * @returns The address, with a note if it was encoded as 0x0.
 */
function innerTargetLabel(transaction: MultiSendTransaction, safeAddress: Address): string {
  const { to, encodedAsZero } = innerTarget(transaction, safeAddress);
  return encodedAsZero ? `${to} ${MULTISEND_SELF_TARGET_NOTE}` : to;
}

/**
 * Describes decoded calldata.
 *
 * @param call - Decoded call.
 * @param data - Its raw calldata.
 * @param indent - Leading spaces.
 * @param context - Currency and Safe address.
 * @returns The lines.
 */
function callLines(call: DecodedCall, data: Hex, indent: number, context: DisplayContext): string[] {
  const { currency, safeAddress } = context;
  switch (call.kind) {
    case 'none':
      return [field(indent, 'Call', 'none (no calldata)')];
    case 'function':
      return [
        field(indent, 'Call', FUNCTION_LABELS.get(call.name) ?? call.name),
        ...call.args.map((argument) => field(indent + NEST_INDENT, argument.name, String(argument.value))),
      ];
    case 'multiSend':
      return [
        field(indent, 'Call', `MultiSend with ${call.transactions.length} transactions ${MULTISEND_UNVERIFIED_NOTE}`),
        ...call.transactions.flatMap(({ transaction, call: inner }, index) => [
          field(
            indent + NEST_INDENT,
            `#${index + 1}`,
            `${operationName(transaction.operation)} to ${innerTargetLabel(transaction, safeAddress)}, ` +
              `value ${formatValue(transaction.value, currency)}, data ${size(transaction.data)} bytes`,
          ),
          ...callLines(inner, transaction.data, indent + 2 * NEST_INDENT, context),
        ]),
      ];
    case 'nestedMultiSend':
      return [field(indent, 'Call', 'nested MultiSend (not decoded)'), field(indent, 'Data (hex)', data)];
    default: {
      const selector = call.selector === undefined ? '' : ` (selector ${call.selector})`;
      return [field(indent, 'Call', `unknown${selector}: ${call.reason}`), field(indent, 'Data (hex)', data)];
    }
  }
}

/**
 * Lists the risks of a decoded call itself.
 *
 * @param site - The call.
 * @param safeAddress - The Safe.
 * @returns Warnings.
 */
function decodedCallWarnings(site: CallSite, safeAddress: Address): string[] {
  const { call } = site;
  switch (call.kind) {
    case 'function': {
      const configChange = SAFE_CONFIG_WARNINGS.get(call.name);
      if (configChange !== undefined) {
        return [`Safe configuration change: ${call.name} ${configChange}`];
      }
      const [spender, amount] = call.args;
      if (call.name === 'approve' && (amount?.value as bigint) >= UNLIMITED_APPROVAL_THRESHOLD) {
        return [`Unlimited/excessive approval: ${spender?.value} may spend ${amount?.value} units of ${site.to}`];
      }
      return [];
    }
    case 'multiSend':
      return call.transactions.flatMap(({ transaction, call: inner }, index) =>
        callWarnings({ ...transaction, to: innerTarget(transaction, safeAddress).to, call: inner }, safeAddress).map(
          (warning) => `MultiSend #${index + 1}: ${warning}`,
        ),
      );
    case 'nestedMultiSend':
      return ['Nested MultiSend not decoded: its transactions are shown as raw hex only'];
    case 'unknown':
      return [`Unknown calldata (selector ${call.selector ?? 'none'}): this tool cannot show what the call does`];
    default:
      return [];
  }
}

/**
 * Lists the risks of a call: DELEGATECALL, a call to the Safe itself, and those of its decoded calldata.
 *
 * @param site - The call.
 * @param safeAddress - The Safe.
 * @returns Warnings.
 */
function callWarnings(site: CallSite, safeAddress: Address): string[] {
  const warnings: string[] = [];
  if (site.operation === OPERATION.DELEGATECALL) {
    warnings.push("DELEGATECALL: the target's code runs as the Safe itself and can take full control of it");
  }
  if (isAddressEqual(site.to, safeAddress)) {
    warnings.push('The transaction calls the Safe itself (a Safe configuration change)');
  }
  return [...warnings, ...decodedCallWarnings(site, safeAddress)];
}

/**
 * Lists the gas refund risks: a refund paid by the Safe can drain it.
 *
 * @param request - What will be signed.
 * @returns Warnings.
 */
function refundWarnings({ transaction }: SigningRequest): string[] {
  const warnings: string[] = [];
  if (transaction.gasPrice !== 0n) {
    warnings.push(
      `Nonzero gasPrice (${transaction.gasPrice}): the Safe pays the executor a gas refund, which can drain funds`,
    );
  }
  if (!isAddressEqual(transaction.gasToken, zeroAddress)) {
    warnings.push(`Non-zero gasToken ${transaction.gasToken}: the gas refund is paid in this token`);
  }
  if (!isAddressEqual(transaction.refundReceiver, zeroAddress)) {
    warnings.push(
      `Non-zero refundReceiver ${transaction.refundReceiver}: the gas refund goes to this address instead of the executor`,
    );
  }
  return warnings;
}

/**
 * Describes what is about to be signed: every transaction field, the decoded calldata (MultiSend inner transactions
 * one level deep), the locally computed safeTxHash and the signer, plus the warnings.
 *
 * @param request - The transaction and its computed hash.
 * @param signer - Address of the chosen key.
 * @returns The lines and warnings.
 */
export function describeTransaction(request: SigningRequest, signer: Address): TransactionReport {
  const { transaction, hash, call } = request;
  const chainName = CHAIN_NAMES.get(transaction.chainId) ?? UNKNOWN_CHAIN_NAME;
  const currency = NATIVE_CURRENCIES.get(transaction.chainId) ?? UNKNOWN_NATIVE_CURRENCY;
  const lines = [
    'Safe transaction to sign (check every line):',
    field(FIELD_INDENT, 'Chain', `${transaction.chainId} (${chainName})`),
    field(FIELD_INDENT, 'Safe', `${transaction.safeAddress} (Safe ${transaction.safeVersion})`),
    field(FIELD_INDENT, 'Nonce', String(transaction.nonce)),
    field(FIELD_INDENT, 'To', transaction.to),
    field(FIELD_INDENT, 'Value', formatValue(transaction.value, currency)),
    field(FIELD_INDENT, 'Operation', operationName(transaction.operation)),
    field(FIELD_INDENT, 'Data', `${size(transaction.data)} bytes`),
    ...callLines(call, transaction.data, FIELD_INDENT, { currency, safeAddress: transaction.safeAddress }),
    field(FIELD_INDENT, 'safeTxGas', String(transaction.safeTxGas)),
    field(FIELD_INDENT, 'baseGas', String(transaction.baseGas)),
    field(FIELD_INDENT, 'gasPrice', String(transaction.gasPrice)),
    field(FIELD_INDENT, 'gasToken', transaction.gasToken),
    field(FIELD_INDENT, 'refundReceiver', transaction.refundReceiver),
    field(FIELD_INDENT, 'safeTxHash', hash),
    field(FIELD_INDENT, 'Signer', signer),
  ];
  const site = { operation: transaction.operation, to: transaction.to, data: transaction.data, call };
  return { lines, warnings: [...callWarnings(site, transaction.safeAddress), ...refundWarnings(request)] };
}

/**
 * Renders a report for the terminal: the details, then each warning on its own prominent line. Every line is made
 * printable, so nothing in the file can inject terminal escape sequences.
 *
 * @param report - Lines and warnings.
 * @returns The text, ending with a newline.
 */
export function renderTransactionReport(report: TransactionReport): string {
  const warnings =
    report.warnings.length === 0 ? ['Warnings: none'] : report.warnings.map((warning) => `${WARNING_PREFIX}${warning}`);
  return `${[...report.lines, ...warnings].map(toPrintable).join('\n')}\n`;
}
