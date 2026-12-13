# Transaction JSON

`ykwallet safe sign` takes one Safe transaction as a JSON object. This example (fake addresses) is an ERC-20 `transfer` of 1000
units on Sepolia:

```json
{
  "safeAddress": "0x5afe5afE5afE5afE5afE5aFe5aFe5Afe5Afe5AfE",
  "chainId": 11155111,
  "safeVersion": "1.4.1",
  "to": "0x70CE070ce070cE070ce070CE070Ce070CE070Ce0",
  "value": "0",
  "data": "0xa9059cbb000000000000000000000000beefbeefbeefbeefbeefbeefbeefbeefbeefbeef00000000000000000000000000000000000000000000000000000000000003e8",
  "operation": 0,
  "safeTxGas": "0",
  "baseGas": "0",
  "gasPrice": "0",
  "gasToken": "0x0000000000000000000000000000000000000000",
  "refundReceiver": "0x0000000000000000000000000000000000000000",
  "nonce": "7",
  "safeTxHash": "0x4d87765992c542ac1080d386f1f06d257462f2e7a6c3bcd1065c02cb40a238a4"
}
```

## Fields

| Field                                                | Format                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `safeAddress`                                        | The Safe.                                                                            |
| `chainId`                                            | JSON number.                                                                         |
| `safeVersion`                                        | `1.3.0`, `1.4.1` or `1.5.0`. Older Safes use another EIP-712 domain and are refused. |
| `to`, `gasToken`, `refundReceiver`                   | Addresses, all lower case or with a valid EIP-55 checksum.                           |
| `value`, `safeTxGas`, `baseGas`, `gasPrice`, `nonce` | Decimal strings (no sign, exponent or leading zero), up to 2^256 − 1.                |
| `data`                                               | `0x`-prefixed hex, `0x` for none.                                                    |
| `operation`                                          | `0` (CALL) or `1` (DELEGATECALL).                                                    |
| `safeTxHash`                                         | Optional. If present, it must equal the hash the tool computes.                      |

The JSON must be at most 1 MiB. Unknown keys and repeated keys are refused.

## Where to get the values

The fields `to` to `nonce` and `safeTxHash` have the same names and values as in the Safe Transaction Service API
response for a multisig transaction, and in the transaction details in Safe{Wallet}. `safeAddress` is the API's `safe`
field, `chainId` is the network, and `safeVersion` is shown in Safe{Wallet} under Settings.

`ykwallet safe sign` without an argument lets you enter them one by one or in a form, each checked as you go, and in online
mode `ykwallet safe sign <safeTxHash>` or `ykwallet safe fetch` gets them from the Transaction Service for you (see
[offline and online mode](services.md)). To copy them by hand instead, get them on another machine and copy them
over. From the API, write numbers as decimal strings, a `null` `data` as `"0x"`, and leave out the other fields.

> [!TIP]
> Include `safeTxHash`: the tool then refuses to sign if any field was copied wrong.

## What gets decoded

- ERC-20 `transfer`, `approve` and `transferFrom`.
- Safe owner, threshold, module, guard, module guard (Safe 1.5.0) and fallback-handler changes.
- One level of MultiSend, DELEGATECALLed to a published Safe MultiSend or MultiSendCallOnly (1.3.0, 1.4.1 or 1.5.0).
  An inner transaction to `0x0` is shown as a call to the Safe itself for the 1.5.0 contracts, which send it there, and
  as the zero address for the older ones, which call it as it is.

⛔ `operation: 1` (DELEGATECALL) is refused unless `to` is one of those MultiSend deployments and `data` is a
`multiSend` batch with no DELEGATECALL inside. A DELEGATECALL runs the target's code as the Safe, so no decoding could
show what it does. A `multiSend` sent with `operation: 0` is shown as unknown calldata, since the Safe does not run it.

⚠️ The tool warns about calls to the Safe itself, configuration changes, unlimited approvals, gas refunds and calldata
it cannot decode.
