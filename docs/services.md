# Network services

`ykwallet` uses the network only for a command that needs it. `ykwallet setup` and `ykwallet address`
never do. `ykwallet safe sign` does not either when you give it the transaction as JSON or build
it in the terminal, no Queue Service is set, and you answer no to pushing the signature: you carry
it to Safe{Wallet} yourself.

These are the services it talks to, and the commands that do:

- The **Transaction Service**, one per chain: `ykwallet safe fetch` and `ykwallet safe sign <safeTxHash>` get the version
  of the Safe from it, which the Queue Service does not send.
- The **Queue Service**, one for every chain: the same two commands get the pending transaction and its chain from it,
  so you do not have to copy its fields by hand. `ykwallet safe push`, and the question `ykwallet safe sign` asks after
  it prints a signature, add your signature to the pending transaction, so it shows in Safe{Wallet} as a confirmation.
  When one is set, `ykwallet safe sign` also asks it whether you
  [already signed](sign.md#signing-the-same-transaction-again) the transaction.
- An **Esplora server** (mempool.space by default): `ykwallet btc balance` and `ykwallet btc send` read the address's
  unspent outputs from it. `btc send` also reads the fee estimates and the transactions that made the outputs it spends,
  and broadcasts through it. See [Bitcoin](btc.md).
- The **npm registry**: `ykwallet update` looks up the latest release there, and has npm install it.

## The configuration file

Each YubiKey has its own configuration, `ykwallet/config-<serial>.json` in `$XDG_CONFIG_HOME` (when it is an absolute
path), or in `~/.config`, so you can use several YubiKeys side by side. The services live there. The file is always [encrypted with a key on your YubiKey](#the-encrypted-configuration): `ykwallet`
refuses a plain one, and no command decrypts it to the disk. It is never written by hand:

- A Safe service that is not set yet is asked for **the first time a command needs it**, and saved. For the Transaction
  Service of a chain Safe hosts one for, and for the Queue Service, Enter takes Safe's hosted one.
- `ykwallet config api-key` stores [the API key](#the-api-key).

A command uses the configuration of the YubiKey you choose when it starts, unlocked by the user PIN you enter then. A
YubiKey without one starts from the defaults, and its first save changes nothing for the others.

To change a service that is already set, delete that YubiKey's file and set everything again. With everything set, the
settings inside the encrypted file look like this:

```json
{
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
| `txServices`   | The Transaction Service of each chain, keyed by chain id. Safe's hosted one is `https://api.safe.global/tx-service/<chain>`, with the chain's EIP-3770 short name (`eth`, `sep`, …). |
| `queueService` | The Queue Service. Safe's hosted one serves every chain.                                                                                                                             |
| `bitcoin`      | The Bitcoin network (`mainnet` or `signet`) and the Esplora server of each. Written with its defaults, which no command changes; see [Bitcoin](btc.md).                              |

A self-hosted service works the same way: give its URL instead. URLs must be `https`; plain `http` is allowed only for
`localhost`, `127.0.0.1` and `[::1]`. The settings are validated whenever they are read or written: unknown keys
are refused, so a typo does not go unnoticed.

Without a terminal (stdin redirected, or no terminal at all), there is no way to type the PIN, so every command that uses
a YubiKey is refused, `ykwallet safe fetch` and `ykwallet safe push` included.

### The language

The language is not a secret and is needed before any PIN is typed, so it has its own plain file next to
the configurations, `ykwallet/language.json`, for every YubiKey:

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

Anyone who can write the configuration file, such as malware, a restored backup or another account on the machine, can
point a service at a server they control. So `ykwallet` reads only a file encrypted with a key on the card it belongs to, which
cannot be read, edited or replaced without it. The first save encrypts it, every later save encrypts it again, and it
is decrypted only in memory, while a command runs.

How it works:

- The card keeps a random 256-bit key and the SHA-256 of the encrypted file in a private data object (`0103`) of its
  OpenPGP application, readable and writable only after the user PIN. The file holds only the encrypted settings
  (AES-256-GCM), the version and the card's serial. Changing any of them is refused too.
- On macOS and Linux, every configuration file `ykwallet` writes is readable by your user only, and so is a folder it
  creates. On Windows, the permissions of the folder apply.
- A plain file is always refused. If you did not put it there, someone replaced yours: delete it and set the services
  again.
- The card needs PIN hashing (KDF), which `ykwallet setup` always turns on. With it off, `ykwallet` refuses to ask for
  the PIN, so the configuration cannot be encrypted or opened with that card. The error says how to turn it on with
  `gpg`. `ykwallet setup` does it too, but it also replaces the Ethereum and Bitcoin keys on the card.
- Every read checks the file against the hash on the card before decrypting it, so a changed file is refused. Every save
  writes a new key and hash to the card.
- The PIN a command starts with unlocks the configuration too, for the whole command: reading and saving it ask for
  nothing more. The PIN is zeroed right after the card checks it. The decrypted settings are kept sealed in memory until
  the command ends.
- A save writes `config-<serial>.json.tmp` first, then the card, then moves the file into place. If the move fails, the next run
  finishes it once the temporary file matches the card.
- `ykwallet setup` never unlocks the configuration or uses the network, and prints the mainnet Bitcoin address;
  `ykwallet address` prints the one of your network, or the mainnet one, with a warning, when the configuration cannot
  be used. Setup warns before it wipes a card that holds a configuration's key.

Its limits:

- **No backup.** A lost card, or one wiped by `ykwallet setup` or `ykman openpgp reset`, loses its configuration:
  nothing can open its file any more. `ykwallet setup` deletes that file once the wipe is done, or
  says why it could not. After a reset with another tool, `ykwallet config api-key` offers to replace it. Until then,
  the commands that need the services stop, and you can also delete the file yourself. Then the defaults hold: set the
  services and the API key again. A second YubiKey keeps its own.
- **One computer at a time.** The card remembers only the last file saved. A copy of the file works on another computer
  until either one saves: after that, the older copy is refused. Without a file there, `ykwallet` uses its defaults, and
  asks before a save replaces the key on the card.
- **Not against code running as you.** Such code can read the PIN as you type it, read the settings from memory during
  a run, or replace `ykwallet` itself.
- **Deleting it goes unnoticed.** Without the file, `ykwallet` has its defaults and no Safe service, as on a new
  machine.

## Signing a pending transaction

Copy the `safeTxHash` from the transaction details in Safe{Wallet}, then:

```sh
ykwallet safe sign 0x<safeTxHash>
```

`ykwallet safe sign` asks for the PIN, fetches the transaction from the Queue Service, which knows its chain, shows it
and asks you to confirm it as usual. With `--chain-id <id>`, a transaction on another chain is refused. Once it has
printed the signature, it asks whether to push it to the Queue Service; no ends there. If the Queue Service already
holds your signature, it shows the transaction and prints [that one](sign.md#signing-the-same-transaction-again)
instead, without asking to confirm or to push. `ykwallet safe sign` without an argument offers the same fetch among its
choices.

`ykwallet safe fetch` and `ykwallet safe push` do the two halves on their own, for a signing machine without a network: run
`ykwallet safe fetch 0x<safeTxHash> > tx.json` on a connected machine, carry `tx.json` over, run
`ykwallet safe sign "$(cat tx.json)"` there, and carry the signature back for `ykwallet safe push 0x<safeTxHash> <signature>`. Both
machines need a YubiKey: the connected one for its configuration, and it need not be the one that signs.

`ykwallet safe fetch` and `ykwallet safe sign` ask only the Queue Service for a transaction. To sign one it does not have,
pass its [JSON](transaction-json.md) to `ykwallet safe sign`, or enter its fields there.

## What the commands trust

- **Neither Safe service is trusted.** A fetched transaction is validated with the same schema as the JSON
  `ykwallet safe sign` takes, its `safeTxHash` is computed from the fields and the chain, and it is refused unless that is the hash you
  asked for, so a service that changes any field is caught before anything is shown or signed. What remains is to check
  that the hash you copied is the one you mean to sign. An already executed transaction is refused, and the `+L2`
  suffix of an L2 Safe's version is dropped, as it shares the EIP-712 domain of the plain one.
- **A reused signature is checked.** `ykwallet safe sign` takes a signature from the Queue Service only when it recovers
  to your address over the `safeTxHash` computed from the fields. A service can hide one, and you sign again, but cannot
  pass off another. It learns the `safeTxHash` you are about to sign.
- **Only the `safeTxHash` and the signature go to the Queue Service.** The service checks that it comes from an owner of
  the Safe, and the owner it was added for is printed: `ykwallet safe push` writes its address alone on stdout, for a
  script. A refusal, such as a signature this owner already gave, is shown with the service's own message. A failed push
  after `ykwallet safe sign` is a warning with the `ykwallet safe push` command to retry with: the signature is already
  printed.
- **The API key goes to every service you configure.** It is sent to each Transaction Service and to the Queue
  Service, so set only hosts you trust with it.
- **No redirects.** A redirect is refused rather than followed, so the API key never goes to another host. Each request
  times out after 30 seconds, and an answer over 2 MiB is refused.

`ykwallet safe fetch` and `ykwallet safe push` need a YubiKey and its PIN only for the configuration. They exit with `0` on success, `1` with one `Error: …`
line on stderr otherwise, and `130` when a question is cancelled with Ctrl+C or Ctrl+D.
