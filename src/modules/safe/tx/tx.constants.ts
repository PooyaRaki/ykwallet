/** Safe versions whose EIP-712 domain is `{ chainId, verifyingContract }`; older ones use another domain. */
export const SUPPORTED_SAFE_VERSIONS = ['1.3.0', '1.4.1', '1.5.0'] as const;

/** EIP-712 types of a Safe transaction, fields in contract order. */
export const SAFE_TX_TYPES = {
  SafeTx: [
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'data', type: 'bytes' },
    { name: 'operation', type: 'uint8' },
    { name: 'safeTxGas', type: 'uint256' },
    { name: 'baseGas', type: 'uint256' },
    { name: 'gasPrice', type: 'uint256' },
    { name: 'gasToken', type: 'address' },
    { name: 'refundReceiver', type: 'address' },
    { name: 'nonce', type: 'uint256' },
  ],
} as const;

/** A uint256 as a decimal string: digits only, no sign, no leading zero. */
export const DECIMAL_PATTERN = /^(?:0|[1-9][0-9]*)$/u;

/** Number of decimal digits of 2^256 - 1. */
export const MAX_UINT256_DIGITS = 78;

/** The hex digits of whole bytes (possibly none), after the `0x` prefix. */
export const HEX_BYTES_DIGITS_PATTERN = /^(?:[0-9a-fA-F]{2})*$/u;

/** Safe operation codes. */
export const OPERATION = { CALL: 0, DELEGATECALL: 1 } as const;
