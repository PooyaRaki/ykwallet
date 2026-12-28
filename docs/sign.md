# Signing a transaction

```sh
ykwallet safe sign '<safe-tx-json>' [options]                  # the transaction JSON
ykwallet safe sign <safeTxHash> [--chain-id <id>] [options]    # fetch it
ykwallet safe sign [options]                                   # choose, or build it here
```

Run it in an interactive terminal. There are three ways to give the transaction:

- **The JSON.** Pass the [transaction JSON](transaction-json.md), in single quotes so the shell leaves it alone (it may
  span several lines), or from a file with `ykwallet safe sign "$(cat tx.json)"`. This works on an air-gapped machine: the
  network is used only to look for [a signature you already gave](#signing-the-same-transaction-again), when a
  Queue Service is set.
- **Its hash.** Pass the `safeTxHash` from Safe{Wallet}. The pending transaction is fetched from the
  [Queue Service](services.md), which serves every chain and says which one it is on, and refused unless its fields,
  the chain included, hash to that `safeTxHash`. The version of the Safe comes from the Transaction Service of that chain.
  Only the Queue Service is asked for the transaction: one it does not have is signed from its JSON,
  or by entering its fields.
- **Nothing.** It asks how to give the transaction: fetch it by its `safeTxHash`, enter its fields one by one, or
  fill in a form, moving between the fields with ↑ and ↓ and pressing Enter to edit one. Each field is checked
  as you enter it, and the ones most transactions leave alone (`value`, `data`, `operation` and the gas fields) start
  at their usual defaults. Building uses the network no more than the JSON does.

| Option                    | Meaning                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'<safe-tx-json>'`        | The transaction as JSON text. At most one of it or a `safeTxHash`; without either, you are asked.                                                 |
| `<safeTxHash>`            | The hash of a pending transaction to fetch.                                                                                                       |
| `--chain-id <id>`         | Refuse the transaction if it is on another chain. Optional, with a `safeTxHash` only: the JSON carries its own.                                   |
| `--signer 0x<address>`    | Use the YubiKey whose key has this address instead of asking. All lower case or a valid EIP-55 checksum.                                          |
| `--i-accept-old-firmware` | Sign with firmware older than 5.7 (EUCLEAK). Every other part of the [card policy](../SECURITY.md#card-policy) still applies. ⚠️ Not recommended. |
| `-h`, `--help`            | Print the help and exit, without touching a card.                                                                                                 |

## Steps

1. **Pick a card.** It lists the connected YubiKeys (serial, firmware, whether it holds a key), reading them only, and applies
   the card policy to each: a card that breaks it is listed as unavailable, with the reason, and cannot be picked. Only
   old firmware can be let through, with `--i-accept-old-firmware`; a blocked PIN is always refused. Pick one by
   number, or confirm the only one with `y`. With `--signer`, exactly one key must have that address.
   For a blocked user PIN, run `ykwallet config unblock-pin`: it needs the admin PIN and keeps the keys. It refuses a
   card without PIN hashing, and the error names the `gpg` steps instead. A blocked admin PIN, alone or with the user
   PIN, may mean someone tried to guess it, and the card can only be wiped: run `ykwallet setup`, which offers to wipe
   it (this destroys the key). `ykwallet safe sign` itself never changes the card's keys or PINs.
2. **Enter the user PIN.** It opens an exclusive session and checks that the serial and address are unchanged. It shows the
   PIN tries left (with one left, type `yes` to go on). A wrong PIN is asked again until the card has no tries left, which
   blocks the PIN. An entry of the wrong length is asked again too, without using up a try. Nothing is fetched or shown
   before the card accepts the PIN.
3. **Validate.** It gets the transaction as you chose (fetched, given or built), checks it and computes the
   `safeTxHash`. A `safeTxHash` in the JSON, or the one you passed, must match.
   Then it looks for [a signature you already gave](#signing-the-same-transaction-again): if there is one, it shows the
   transaction, prints that signature and ends here.
4. **Review.** It locks the card, then shows the decoded transaction, the `safeTxHash`, the signer and any warnings. Type `sign` to go on;
   anything else aborts.
5. **Sign.** It checks again that the card is the same one. Enter the user PIN a second time, since `ykwallet` does not
   keep it, then touch the YubiKey. 👆
6. **Push.** It prints the signature, then asks whether to push it to the Queue Service; no,
   the default, ends there. After a yes, a Queue Service not set yet is asked for first. A failed push, an answer other
   than yes or no, or Ctrl+C there, is a warning with the `ykwallet safe push` command to retry with, and the exit code
   stays 0: the signature is already printed.

Only the signature (`0x` and 130 hex digits) goes to stdout; prompts, the transaction details and errors go to stderr,
so `ykwallet safe sign '<safe-tx-json>' > signature.txt` works.

> [!TIP]
> No YubiKey found while GnuPG is running? scdaemon holds the card: run `gpgconf --kill scdaemon`.

## Signing the same transaction again

A YubiKey uses a new random number for every signature, so signing a transaction twice gives two different signatures.
Both are valid, and the Safe counts them as one owner. To give you the same one again, `ykwallet safe sign` asks the
[Queue Service](services.md), where signatures are pushed, for the ones it holds, and reuses yours. It needs no
confirmation, second PIN or touch, and does not offer to push it, as the service already has it.

A new signature is made, after a note on stderr, when no Queue Service is set, the lookup fails, or the service does not
hold yours. A signature you did not push is not found, as `ykwallet` never saves one on the disk.

A Queue Service is asked for and saved the first time one is needed: when you give `ykwallet safe sign` or
`ykwallet safe fetch` a `safeTxHash`, answer yes to the question whether to push, or run `ykwallet safe push`. The
service stays set, so every later `ykwallet safe sign` asks it for your signature: leave it unset on a machine without a
network. With a `safeTxHash`, the signatures come with the transaction, so there is no second request.

## Exit codes

`ykwallet setup` uses the same codes.

| Code  | Meaning                                                                                                                                               |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0`   | Done. The result is on stdout.                                                                                                                        |
| `1`   | Any error or refusal: bad arguments or JSON, a hash mismatch, the card policy, a blocked PIN, an aborting answer. One `Error: …` line goes to stderr. |
| `129` | SIGHUP (the terminal went away).                                                                                                                      |
| `130` | Ctrl+C or Ctrl+D at a prompt, which prints `… cancelled` without `Error:`, or SIGINT.                                                                 |
| `143` | SIGTERM.                                                                                                                                              |

On a signal during the card session, the tool resets the card before it exits, and it always restores the terminal.
If stdin closes while a prompt waits, it fails with `Error: Terminal input closed` (exit code `1`) and resets the card.
