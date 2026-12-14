// The fields of a Safe transaction and of a safeTxHash to fetch, as the builder asks for them. Each is checked as the
// transaction JSON is, so a mistake shows at the field rather than at the end.
import type { z } from 'zod';
import { zeroAddress } from 'viem';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { chainIdSchema } from '#src/core/config/config.schemas.ts';
import type { FormField } from '#src/core/terminal/terminal.types.ts';
import { SAFE_TX_MESSAGES } from '#src/modules/safe/tx/tx.messages.ts';
import { addressSchema } from '#src/shared/validation/validation.schemas.ts';
import { BUILDER_MESSAGES } from '#src/modules/safe/sign/builder/builder.messages.ts';
import { hexDataSchema, decimalUint256Schema } from '#src/modules/safe/tx/tx.schemas.ts';
import { OPERATION, SUPPORTED_SAFE_VERSIONS } from '#src/modules/safe/tx/tx.constants.ts';
import { DATA_MAX_LENGTH, FIELD_MAX_LENGTH } from '#src/modules/safe/sign/builder/builder.constants.ts';

/**
 * Builds a field check from a schema.
 *
 * @param {z.ZodType} schema - The schema the value must pass.
 *
 * @returns {(value: string) => string | undefined} The check: the schema's first message, or `undefined`.
 */
function checkWith(schema: z.ZodType): (value: string) => string | undefined {
  return (value: string): string | undefined => {
    const parsed = schema.safeParse(value);
    return parsed.success ? undefined : (parsed.error.issues[0]?.message ?? '');
  };
}

/**
 * Builds a field named after its key in the transaction JSON (Safe's own field names).
 *
 * @param {string} key - The JSON key, also the label.
 * @param {string} hint - The expected format.
 * @param {(value: string) => string | undefined} check - Checks a value.
 * @param {string} [defaultValue] - The value Enter takes; the field is required without one.
 *
 * @returns {FormField} The field.
 */
function field(
  key: string,
  hint: string,
  check: (value: string) => string | undefined,
  defaultValue?: string,
): FormField {
  const maxLength = key === 'data' ? DATA_MAX_LENGTH : FIELD_MAX_LENGTH;
  return { key, label: key, hint, defaultValue, maxLength, check };
}

/**
 * Checks a Safe version.
 *
 * @param {string} value - The version typed.
 *
 * @returns {string | undefined} Why it is refused, or `undefined` for a supported version.
 */
function checkSafeVersion(value: string): string | undefined {
  const versions: readonly string[] = SUPPORTED_SAFE_VERSIONS;
  return versions.includes(value) ? undefined : SAFE_TX_MESSAGES.safeVersionRange;
}

/**
 * Checks an operation.
 *
 * @param {string} value - The operation typed.
 *
 * @returns {string | undefined} Why it is refused, or `undefined` for CALL or DELEGATECALL.
 */
function checkOperation(value: string): string | undefined {
  const operations = [OPERATION.CALL, OPERATION.DELEGATECALL].map(String);
  return operations.includes(value) ? undefined : SAFE_TX_MESSAGES.operationRange;
}

/**
 * The fields of a Safe transaction, in the order they are asked: the ones to fill in first, then the ones whose
 * defaults (no value, no data, a CALL, no gas refund) fit most transactions.
 *
 * @returns {readonly FormField[]} The fields, keyed as in the transaction JSON.
 */
export function transactionFields(): readonly FormField[] {
  const address = checkWith(addressSchema);
  const decimal = checkWith(decimalUint256Schema);
  const { addressHint, decimalHint } = BUILDER_MESSAGES;
  return [
    field('safeAddress', addressHint, address),
    field('chainId', BUILDER_MESSAGES.chainIdHint, checkWith(chainIdSchema)),
    field(
      'safeVersion',
      `${SUPPORTED_SAFE_VERSIONS.join(', ')}; ${BUILDER_MESSAGES.safeVersionHint}`,
      checkSafeVersion,
    ),
    field('to', addressHint, address),
    field('value', BUILDER_MESSAGES.valueHint, decimal, '0'),
    field('data', BUILDER_MESSAGES.dataHint, checkWith(hexDataSchema), '0x'),
    field('operation', BUILDER_MESSAGES.operationHint, checkOperation, String(OPERATION.CALL)),
    field('nonce', decimalHint, decimal),
    field('safeTxGas', decimalHint, decimal, '0'),
    field('baseGas', decimalHint, decimal, '0'),
    field('gasPrice', decimalHint, decimal, '0'),
    field('gasToken', addressHint, address, zeroAddress),
    field('refundReceiver', addressHint, address, zeroAddress),
  ];
}

/**
 * The fields that name a pending transaction to fetch.
 *
 * @returns {readonly FormField[]} The safeTxHash and the chain id.
 */
export function pendingTransactionFields(): readonly FormField[] {
  return [
    field('safeTxHash', BUILDER_MESSAGES.hashHint, checkWith(hash32Schema)),
    field('chainId', BUILDER_MESSAGES.chainIdHint, checkWith(chainIdSchema)),
  ];
}
