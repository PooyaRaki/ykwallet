# YubiKey Safe Signer

A command-line tool that signs [Safe](https://safe.global) multisig transactions with the OpenPGP signature key of a
YubiKey, over PC/SC. It takes the transaction as a JSON argument, checks it, computes the EIP-712 `safeTxHash` itself,
shows you what the transaction does, and prints a 65-byte owner signature (`r‖s‖v`, `v` = 27/28) that Safe accepts.

The tool never uses the network and never writes to the card. See [SECURITY.md](SECURITY.md) for the threat model and
the card settings it requires.

## Requirements

- [Bun](https://bun.sh) 1.4.4.
- A YubiKey with firmware 5.7 or later, with a secp256k1 key in the OpenPGP signature slot.
- `pcscd` running (Debian/Ubuntu: `sudo apt install pcscd`, then `sudo systemctl enable --now pcscd.socket`).
- To build the native `@pokusew/pcsclite` addon: a C/C++ toolchain (`make`, `g++`, `python3`) and the pcsc-lite
  development headers (Debian/Ubuntu: `sudo apt install build-essential python3 libpcsclite-dev`).

## Install

```sh
bun install --frozen-lockfile
```

`bunfig.toml` already sets `frozenLockfile`, `exact` and a 7-day `minimumReleaseAge`, so a plain `bun install` also
refuses to change the lockfile. `@pokusew/pcsclite` is the only dependency allowed to run an install script
(`trustedDependencies`), which builds its native addon.

## Usage

```sh
bun sign '<safe-tx-json>' [--signer 0x<address>] [--i-accept-insecure-card]
```

Pass the transaction JSON itself as the first argument, in single quotes so the shell leaves it alone:

```sh
bun sign '{"safeAddress":"0x…","chainId":11155111,…}' --signer 0x<address>
```

The JSON may span several lines inside the quotes. If you have it saved, `bun sign "$(cat tx.json)"` also works.

Run it in an interactive terminal; it refuses to run if stdin is not a TTY. The steps are:

1. It validates the JSON and computes the `safeTxHash`. If the JSON has a `safeTxHash`, it must match.
2. It lists the connected YubiKeys (serial, firmware, signer address), reading them only. Pick one by number, or
   confirm the only one with `y`. With `--signer`, exactly one key must have that address.
3. It opens an exclusive session to that card and checks that the serial and address are unchanged. It then applies
   the card policy (see [SECURITY.md](SECURITY.md#card-policy)). A blocked user PIN is refused here, even with
   `--i-accept-insecure-card`; unblock it with the reset code or admin PIN first.
4. It shows the decoded transaction, the `safeTxHash`, the signer and any warnings. Type `sign` to go on; any other
   answer aborts.
5. It shows how many PIN tries are left; with one left, type `yes` to go on. Enter the user PIN (PW1), then touch the
   YubiKey.

Only the signature goes to stdout (`0x` followed by 130 hex digits). Prompts, the transaction details and errors go
to stderr, so `bun sign '<safe-tx-json>' > signature.txt` works. If the tool reports that no YubiKey was found and GnuPG is
running, run `gpgconf --kill scdaemon`, because scdaemon holds the card.

### Options

| Option                     | Meaning                                                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `'<safe-tx-json>'`         | The transaction as JSON text (required, exactly one).                                                                                        |
| `--signer 0x<address>`     | Use the YubiKey whose signature key has this address, instead of asking. The address must be all lower case or have a valid EIP-55 checksum. |
| `--i-accept-insecure-card` | Sign even if the card breaks the card policy, with a loud warning. Not recommended.                                                          |

### Exit codes

| Code  | Meaning                                                                                                                                                                                       |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0`   | Signed. The signature is on stdout.                                                                                                                                                           |
| `1`   | Any error or refusal, including invalid arguments or transaction JSON, hash mismatch, card policy violation, a wrong PIN, or an answer other than `sign`. One `Error: …` line goes to stderr. |
| `129` | SIGHUP (the terminal went away).                                                                                                                                                              |
| `130` | Cancelled with Ctrl+C or Ctrl+D at a prompt, or SIGINT. A cancelled prompt prints `… cancelled` (for example `PIN entry cancelled`), without the `Error:` prefix.                             |
| `143` | SIGTERM.                                                                                                                                                                                      |

On SIGINT, SIGTERM or SIGHUP during the card session, the tool resets the card and then exits. It always restores the
terminal. If stdin closes or fails while a prompt waits for input, the tool fails with `Error: Terminal input closed`
(exit code `1`) and resets the card.

## The transaction JSON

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

The addresses above are fake. The example is an ERC-20 `transfer` of 1000 units on Sepolia.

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

The transaction fields (`to` to `nonce`) and `safeTxHash` have the same names and values as in the Safe Transaction
Service API response for a multisig transaction and in the transaction details in Safe{Wallet}. `safeAddress` is the
API's `safe` field, `chainId` is the network, and `safeVersion` is the Safe's version, shown in Safe{Wallet} under
Settings. The tool never uses the network, so get these values on another machine and copy them over. When
copying from the API, write numbers as decimal strings, write a `null` `data` as `"0x"`, and leave out the other
fields. Including `safeTxHash` is recommended: the tool then refuses to sign if any field was copied wrong.

The tool decodes ERC-20 `transfer`, `approve` and `transferFrom`, Safe owner, threshold, module, guard, module
guard (Safe 1.5.0) and fallback-handler changes, and one level of MultiSend. A MultiSend inner transaction to
`0x0` is shown as a call to the Safe itself, because the canonical MultiSend contracts (1.4.1 and later) send it
there. It warns about DELEGATECALL, calls to the Safe itself,
configuration changes, unlimited approvals, gas refunds and calldata it cannot decode.

## Development

| Command         | What it does                                                                                                                        |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `bun test`      | Unit tests (no hardware needed).                                                                                                    |
| `bun run check` | Biome (`all` preset, warnings are errors), `tsc` strict, and the tests with coverage (at least 99% of lines and 100% of functions). |
| `bun run fix`   | Applies Biome's safe fixes.                                                                                                         |

`src/sign.ts` only connects the real process streams and the native pcsclite binding to `runSignCommand` in
`src/cli/sign-command.ts`. No test imports it, so it is not in the coverage report. Everything else is tested with
fakes.
