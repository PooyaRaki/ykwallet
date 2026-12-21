# Offline and online mode

`ykwallet` starts in **offline mode**: it never contacts anything over the network. You give `ykwallet safe sign` the
transaction yourself, as JSON or by building it in the terminal, and carry the signature to Safe{Wallet} yourself.

In **online mode** it can also talk to the Safe services:

- The **Transaction Service**: `ykwallet safe fetch`, and `ykwallet safe sign <safeTxHash>`, get a pending transaction from it, so you
  do not have to copy its fields by hand.
- The **Queue Service**: `ykwallet safe push`, and the question `ykwallet safe sign` asks after it prints a signature, add your
  signature to the pending transaction, so it shows in Safe{Wallet} as a confirmation.

```sh
ykwallet mode            # shows the mode
ykwallet mode online     # allows the Safe services
ykwallet mode offline    # back to no network at all
```

Some commands run in one mode only, and are refused in the other with an error that names the command that switches:

| Command               | Runs in                                                                     |
| --------------------- | --------------------------------------------------------------------------- |
| `ykwallet setup`      | Offline mode only: the seed phrase never meets a machine set to go online   |
| `ykwallet safe fetch` | Online mode only                                                            |
| `ykwallet safe push`  | Online mode only                                                            |
| everything else       | Both modes; `ykwallet safe sign` needs online mode only to use the services |

The check is the mode in the configuration file, made once by the CLI before any of these commands runs; it does not
probe the network. `--help` works in either mode.

## The configuration file

The mode and the services live in `ykwallet/config.json` in `$XDG_CONFIG_HOME` (when it is an absolute path), or in
`~/.config`. There is no need to write it by hand:

- `ykwallet mode` writes the mode. Without a file, `ykwallet` is offline.
- In online mode, a service that is not set yet is asked for **the first time a command needs it**, and saved. For the
  Transaction Service of a chain Safe hosts one for, and for the Queue Service, Enter takes Safe's hosted one.

A file with everything set looks like this:

```json
{
  "mode": "online",
  "txServices": {
    "1": "https://api.safe.global/tx-service/eth",
    "11155111": "https://api.safe.global/tx-service/sep"
  },
  "queueService": "https://api.safe.global/queue"
}
```

| Key            | Meaning                                                                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mode`         | `offline` (the default) or `online`.                                                                                                                                                 |
| `txServices`   | The Transaction Service of each chain, keyed by chain id. Safe's hosted one is `https://api.safe.global/tx-service/<chain>`, with the chain's EIP-3770 short name (`eth`, `sep`, …). |
| `queueService` | The Queue Service. Safe's hosted one serves every chain.                                                                                                                             |

A self-hosted service works the same way: give its URL instead. URLs must be `https`; plain `http` is allowed only for
`localhost`, `127.0.0.1` and `[::1]`. The file is validated whenever it is read or written: unknown keys are refused,
so a typo does not go unnoticed.

Without a terminal (in a script, or with stdin redirected), nothing is asked: a missing service is an error, so set it
first in a terminal, or in the file.

### The API key

The API key never goes in a plain file: a plain file with an `apiKey` is refused. Store it in an
[encrypted configuration](#the-encrypted-configuration) with `ykwallet config api-key`, or set it in the environment,
for example from a password manager, so it is never stored in plain text on the disk:

```sh
export YKWALLET_API_KEY=…
```

It is sent to both services as `Authorization: Bearer <key>`, and must be visible ASCII without spaces. Safe's hosted
services need one from Safe's developer portal; a self-hosted service may need none. The key only grants access to the
services' API: it cannot sign or move funds. `YKWALLET_API_KEY`, when set, wins over a stored key.

## The encrypted configuration

Anyone who can write the configuration file, such as malware, a restored backup or another account on the machine,
can point a service at a server they control. Encrypting the file stops that:

| Command                   | Does                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `ykwallet config encrypt` | Encrypts the file with a new key stored on the YubiKey you pick, behind its user PIN |
| `ykwallet config decrypt` | Writes the file back as plain JSON and clears the key on the card                    |
| `ykwallet config api-key` | Asks for the API key without showing it and stores it in the encrypted file          |

How it works:

- The card keeps a random 256-bit key and the SHA-256 of the encrypted file in a private data object (`0103`) of its
  OpenPGP application, readable and writable only after the user PIN. The file holds only the encrypted settings
  (AES-256-GCM), the version and the card's serial, so `ykwallet` knows which card to ask for.
- Every read checks the file against the hash on the card before decrypting it, so a changed file, or an older copy
  put back, is refused. Every save writes a new key and hash to the card.
- The PIN is typed once per run, when a command first needs the configuration, and zeroed right after the card checks
  it. The decrypted settings are kept sealed in memory until the command ends.
- `ykwallet safe sign` with an encrypted configuration asks for the PIN twice: first to unlock the configuration, then,
  after you review the transaction and type `sign`, to sign. It signs only with the card that holds the configuration's
  key.
- A save writes `config.json.tmp` first, then the card, then moves the file into place. If the move fails, the next run
  finishes it once the temporary file matches the card.
- After `ykwallet` writes a plain configuration in a terminal, it offers to encrypt it: `yes`, `no` (ask again next
  time), or `never`, which adds `"encryptionPrompt": false` to the file.
- `ykwallet setup` warns before it wipes the card that holds the configuration's key.

Its limits:

- **No backup.** A lost card, or one wiped by `ykwallet setup` or `ykman openpgp reset`, loses the configuration:
  set the services and the API key again.
- **One card.** The key lives on one YubiKey, and only that card can sign while the configuration is encrypted. Run
  `ykwallet config decrypt` before switching cards.
- **Not against code running as you.** Such code can read the PIN as you type it, read the settings from memory during
  a run, or replace `ykwallet` itself.
- `--help`, `--version` and commands that do not read the configuration never ask for the card.

## Signing a pending transaction

Copy the `safeTxHash` from the transaction details in Safe{Wallet}, then:

```sh
ykwallet safe sign 0x<safeTxHash> --chain-id 1
```

`ykwallet safe sign` fetches the transaction, shows it and asks you to confirm it as usual. Once it has printed the
signature, it asks whether to push it to the Queue Service; no ends there. `ykwallet safe sign` without an argument offers the
same fetch among its choices.

`ykwallet safe fetch` and `ykwallet safe push` do the two halves on their own, for an offline signing machine: run
`ykwallet safe fetch 0x<safeTxHash> --chain-id 1 > tx.json` on a connected one, carry `tx.json` over, run
`ykwallet safe sign "$(cat tx.json)"` there, and carry the signature back for `ykwallet safe push 0x<safeTxHash> <signature>`.

## What the commands trust

- **The Transaction Service is not trusted.** A fetched transaction is validated with the same schema as the JSON
  `ykwallet safe sign` takes, its `safeTxHash` is computed from the fields, and it is refused unless that is the hash you
  asked for, so a service that changes any field is caught before anything is shown or signed. What remains is to check
  that the hash you copied is the one you mean to sign. An already executed transaction is refused, and the `+L2`
  suffix of an L2 Safe's version is dropped, as it shares the EIP-712 domain of the plain one.
- **Only the signature goes to the Queue Service.** The service checks that it comes from an owner of the Safe, and
  the owner it was added for is printed: `ykwallet safe push` writes its address alone on stdout, for a script. A refusal, such as a signature this owner already gave, is shown with the
  service's own message. A failed push after `ykwallet safe sign` is a warning with the `ykwallet safe push` command to retry with:
  the signature is already printed.
- **The API key goes to every service you configure.** It is sent to each Transaction Service and to the Queue
  Service, so set only hosts you trust with it.
- **No redirects.** A redirect is refused rather than followed, so the API key never goes to another host. Each request
  times out after 30 seconds, and an answer over 2 MiB is refused.

`ykwallet safe fetch`, `ykwallet safe push` and `ykwallet mode` need no YubiKey, and exit with `0` on success, `1` with one `Error: …`
line on stderr otherwise, and `130` when a question is cancelled with Ctrl+C or Ctrl+D.
