# Offline and online mode

`ykwallet` starts in **offline mode**: it never contacts anything over the network. You give `ykwallet safe sign` the
transaction yourself, as JSON or by building it in the terminal, and carry the signature to Safe{Wallet} yourself.

In **online mode** it can also talk to the Safe services, to an Esplora server for Bitcoin, and to npm for updates:

- The **Transaction Service**: `ykwallet safe fetch`, and `ykwallet safe sign <safeTxHash>`, get a pending transaction from it, so you
  do not have to copy its fields by hand.
- The **Queue Service**: `ykwallet safe push`, and the question `ykwallet safe sign` asks after it prints a signature, add your
  signature to the pending transaction, so it shows in Safe{Wallet} as a confirmation.
- An **Esplora server** (mempool.space by default): `ykwallet btc balance` and `ykwallet btc send` read the address's
  unspent outputs from it. `btc send` also reads the fee estimates and the transactions that made the outputs it spends,
  and broadcasts through it. See [Bitcoin](btc.md).
- The **npm registry**: `ykwallet update` looks up the latest release there, and has npm install it.

```sh
ykwallet mode            # shows the mode
ykwallet mode online     # allows the Safe services, Esplora and npm
ykwallet mode offline    # back to no network at all
```

Some commands run only online, and are refused offline with an error that names the command that switches:

| Command                | Runs in                                                                     |
| ---------------------- | --------------------------------------------------------------------------- |
| `ykwallet safe fetch`  | Online mode only                                                            |
| `ykwallet safe push`   | Online mode only                                                            |
| `ykwallet update`      | Online mode only                                                            |
| `ykwallet btc balance` | Online mode only                                                            |
| `ykwallet btc send`    | Online mode only                                                            |
| everything else        | Both modes; `ykwallet safe sign` needs online mode only to use the services |

The check is the mode in the configuration file, made once by the CLI before any of these commands runs; it does not
probe the network. `--help` works in either mode.

## The configuration file

The mode and the services live in `ykwallet/config.json` in `$XDG_CONFIG_HOME` (when it is an absolute path), or in
`~/.config`. The file is always [encrypted with a key on your YubiKey](#the-encrypted-configuration): `ykwallet`
refuses a plain one. There is no need to write it by hand:

- `ykwallet mode` writes the mode. Without a file, `ykwallet` is offline.
- In online mode, a service that is not set yet is asked for **the first time a command needs it**, and saved. For the
  Transaction Service of a chain Safe hosts one for, and for the Queue Service, Enter takes Safe's hosted one.

The first save asks which YubiKey keeps the key; every save, and the first read of a command, asks for its user PIN.

To write the settings yourself, put them in the file as plain JSON and run `ykwallet config encrypt`. With
everything set, they look like this:

```json
{
  "mode": "online",
  "txServices": {
    "1": "https://api.safe.global/tx-service/eth",
    "11155111": "https://api.safe.global/tx-service/sep"
  },
  "queueService": "https://api.safe.global/queue",
  "bitcoin": {
    "network": "mainnet",
    "esplora": { "mainnet": "https://mempool.space/api", "signet": "https://mempool.space/signet/api" }
  }
}
```

| Key            | Meaning                                                                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mode`         | `offline` (the default) or `online`.                                                                                                                                                 |
| `txServices`   | The Transaction Service of each chain, keyed by chain id. Safe's hosted one is `https://api.safe.global/tx-service/<chain>`, with the chain's EIP-3770 short name (`eth`, `sep`, …). |
| `queueService` | The Queue Service. Safe's hosted one serves every chain.                                                                                                                             |
| `bitcoin`      | The Bitcoin network (`mainnet`, the default, or `signet`) and the Esplora server of each. Written with its defaults; see [Bitcoin](btc.md).                                          |

A self-hosted service works the same way: give its URL instead. URLs must be `https`; plain `http` is allowed only for
`localhost`, `127.0.0.1` and `[::1]`. The settings are validated whenever they are read or written: unknown keys
are refused, so a typo does not go unnoticed.

Without a terminal (in a script, or with stdin redirected), there is no way to type the PIN, so once there is a
configuration, a command that needs it is refused.

### The language

The language is not a secret and is needed before any PIN is typed, so it has its own plain file next to
`config.json`, `ykwallet/language.json`:

```json
{ "language": "de" }
```

It takes `en`, `de`, `es` or `fr`. Without the file, `ykwallet` follows the language of your system. `YKWALLET_LANGUAGE` overrides
it for one command.

### The API key

Store the API key in the encrypted configuration with `ykwallet config api-key`, or set it in the environment,
for example from a password manager, so it is never stored in plain text on the disk:

```sh
export YKWALLET_API_KEY=…
```

It is sent to both Safe services (never to Esplora) as `Authorization: Bearer <key>`, and must be visible ASCII without spaces. Safe's hosted
services need one from Safe's developer portal; a self-hosted service may need none. The key only grants access to the
services' API: it cannot sign or move funds. `YKWALLET_API_KEY`, when set, wins over a stored key.
`ykwallet` does not pass it on to npm.

## The encrypted configuration

Anyone who can write the configuration file, such as malware, a restored backup or another account on the machine,
can point a service at a server they control. So `ykwallet` reads only a file encrypted with a key on
your card, which cannot be read, edited or replaced without it:

| Command                   | Does                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `ykwallet config encrypt` | Shows the settings of a plain file, asks, and encrypts them with a new key on a card |
| `ykwallet config decrypt` | Writes the file back as plain JSON and clears the key on the card                    |
| `ykwallet config api-key` | Asks for the API key without showing it and stores it in the encrypted file          |

How it works:

- The card keeps a random 256-bit key and the SHA-256 of the encrypted file in a private data object (`0103`) of its
  OpenPGP application, readable and writable only after the user PIN. The file holds only the encrypted settings
  (AES-256-GCM), the version and the card's serial, so `ykwallet` knows which card to ask for. Changing any of them is
  refused too.
- On macOS and Linux, every configuration file `ykwallet` writes is readable by your user only, and so is a folder it
  creates. On Windows, the permissions of the folder apply.
- A plain file is refused everywhere but in `ykwallet config encrypt`, which shows every setting in it and encrypts
  them only once you say yes. If `ykwallet` refuses a plain file you did not write, someone replaced yours: check the
  settings before you say yes.
- The card needs PIN hashing (KDF), which `ykwallet setup` always turns on. With it off, `ykwallet` refuses to ask for
  the PIN, so the configuration cannot be encrypted or opened with that card. The error says how to turn it on with
  `gpg`. `ykwallet setup` does it too, but it also replaces the Ethereum and Bitcoin keys on the card.
- Every read checks the file against the hash on the card before decrypting it, so a changed file, or an older copy
  put back, is refused. Every save writes a new key and hash to the card.
- The configuration is unlocked once per run, when a command first needs it. A wrong PIN is asked again, as for
  signing. The PIN is zeroed right after the card checks
  it. The decrypted settings are kept sealed in memory until the command ends.
- `ykwallet safe sign` and `ykwallet btc send` ask for the PIN twice: first to unlock the configuration, then, after
  you review and confirm the transaction, to sign. They sign only with the card that holds the configuration's key.
- A save writes `config.json.tmp` first, then the card, then moves the file into place. If the move fails, the next run
  finishes it once the temporary file matches the card.
- `ykwallet setup` never unlocks the configuration, so it runs in either mode (it never uses the network) and prints
  the mainnet Bitcoin address; `ykwallet btc address` prints the one of your network. It warns before it wipes the card that holds the configuration's key.
- To edit the file by hand, run `ykwallet config decrypt`, change it, and run `ykwallet config encrypt`: `ykwallet` refuses it
  in between.

Its limits:

- **No backup.** A lost card, or one wiped by `ykwallet setup` or `ykman openpgp reset`, loses the configuration:
  delete `config.json`, then set the services and the API key again.
- **One card.** The key lives on one YubiKey, and only that card can sign while there is a configuration. To
  switch cards, run `ykwallet config decrypt`, then `ykwallet config encrypt` with the other one.
- **Not against code running as you.** Such code can read the PIN as you type it, read the settings from memory during
  a run, or replace `ykwallet` itself.
- **Deleting it goes unnoticed.** Without the file, `ykwallet` is offline with no services, as on a new machine.

`--help`, `--version` and commands that do not read the configuration never ask for the card.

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

`ykwallet safe fetch`, `ykwallet safe push` and `ykwallet mode` need the YubiKey only to unlock the configuration, and exit with `0` on success, `1` with one `Error: …`
line on stderr otherwise, and `130` when a question is cancelled with Ctrl+C or Ctrl+D.
