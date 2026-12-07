# Signing a transaction

```sh
yksafe sign '<safe-tx-json>' [--signer 0x<address>] [--i-accept-old-firmware]
```

Pass the [transaction JSON](transaction-json.md) itself, in single quotes so the shell leaves it alone (it may span
several lines), or from a file with `yksafe sign "$(cat tx.json)"`. Run it in an interactive terminal.

| Option                    | Meaning                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'<safe-tx-json>'`        | The transaction as JSON text. Required, exactly one.                                                                                              |
| `--signer 0x<address>`    | Use the YubiKey whose key has this address instead of asking. All lower case or a valid EIP-55 checksum.                                          |
| `--i-accept-old-firmware` | Sign with firmware older than 5.7 (EUCLEAK). Every other part of the [card policy](../SECURITY.md#card-policy) still applies. ⚠️ Not recommended. |
| `-h`, `--help`            | Print the help and exit, without touching a card.                                                                                                 |

## Steps

1. **Validate.** It checks the JSON and computes the `safeTxHash`. A `safeTxHash` in the JSON must match.
2. **Pick a card.** It lists the connected YubiKeys (serial, firmware, signer address), reading them only, and applies
   the card policy to each: a card that breaks it is listed as unavailable, with the reason, and cannot be picked. Only
   old firmware can be let through, with `--i-accept-old-firmware`; a blocked PIN is always refused. Pick one by
   number, or confirm the only one with `y`. With `--signer`, exactly one key must have that address.
3. **Check the card.** It opens an exclusive session and checks that the serial and address are unchanged.
   A blocked user PIN: unblock it with the admin PIN (`gpg --card-edit`, then `admin`, `passwd` and option 2). A
   blocked admin PIN, alone or with the user PIN, may mean someone tried to guess it, and the card can only be wiped:
   run `yksafe setup`, which offers to wipe it (this destroys the key). `yksafe sign` itself never changes the card.
4. **Review.** It shows the decoded transaction, the `safeTxHash`, the signer and any warnings. Type `sign` to go on;
   anything else aborts.
5. **Sign.** It shows the PIN tries left (with one left, type `yes` to go on). Enter the user PIN (PW1), then touch the
   YubiKey. 👆

Only the signature (`0x` and 130 hex digits) goes to stdout; prompts, the transaction details and errors go to stderr,
so `yksafe sign '<safe-tx-json>' > signature.txt` works.

> [!TIP]
> No YubiKey found while GnuPG is running? scdaemon holds the card: run `gpgconf --kill scdaemon`.

## Exit codes

`yksafe setup` uses the same codes.

| Code  | Meaning                                                                                                                                             |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0`   | Done. The result is on stdout.                                                                                                                      |
| `1`   | Any error or refusal: bad arguments or JSON, a hash mismatch, the card policy, a wrong PIN, an aborting answer. One `Error: …` line goes to stderr. |
| `129` | SIGHUP (the terminal went away).                                                                                                                    |
| `130` | Ctrl+C or Ctrl+D at a prompt, which prints `… cancelled` without `Error:`, or SIGINT.                                                               |
| `143` | SIGTERM.                                                                                                                                            |

On a signal during the card session, the tool resets the card before it exits, and it always restores the terminal.
If stdin closes while a prompt waits, it fails with `Error: Terminal input closed` (exit code `1`) and resets the card.
