# Bitcoin

`ykwallet btc` receives and sends bitcoin with the key `ykwallet setup` puts in the YubiKey's OpenPGP
**authentication** slot. The Ethereum key stays in the signature slot; both come from the same seed phrase (see
[Setting up a YubiKey](setup.md)).

| Command                                                           | Does                                                      |
| ----------------------------------------------------------------- | --------------------------------------------------------- |
| `ykwallet btc balance`                                            | Prints the balance and every unspent output               |
| `ykwallet btc send <address> <amount\|max> [--fee-rate <sat/vB>]` | Builds, shows, signs on the card and broadcasts a payment |

To get the address, run [`ykwallet address`](#the-address), which prints it after the Ethereum one.

Every `btc` command names the network on its first line of stderr and the server it contacts on the next, and puts only
its result on stdout: the balance report, or the transaction id. Each one
starts the same way: it lists the connected YubiKeys, you pick one, and you enter its user PIN. Nothing is shown or sent
before the card accepts it.

## One address per card

The card holds one private key per slot and cannot derive child keys, so the wallet has **one address**, the native
SegWit (`bc1q…`) address of the BIP-84 key `m/84'/0'/0'/0/0`. Every payment is received there, and change goes back to
it. This is a limit of the hardware, not a choice, and it has a privacy cost: anyone who knows the address can see
every payment it received and sent, and link them to each other.

The same 24 words, with the same passphrase, restore that address in any standard wallet (Sparrow, Electrum, a
Ledger), on the first BIP-84 receive address of account 0: enter the passphrase as the wallet's BIP-39 passphrase
(Sparrow and Electrum call it that; a Ledger calls it a passphrase too). Without it the wallet shows another, empty
address.

On signet, ykwallet uses the same path, `m/84'/0'/0'/0/0`, as on mainnet. Standard wallets use `m/84'/1'/0'/0/0` for
test networks, so a signet restore in Sparrow or Electrum shows another address unless you set the derivation path to
`m/84'/0'/0'` by hand. Mainnet restores need nothing special.

A card set up before ykwallet had Bitcoin has an empty authentication slot: the `btc` commands refuse it and point to
`ykwallet setup`. Run setup again with your seed phrase (option 3) to add the Bitcoin key; the Ethereum address stays
the same.

## The address

`ykwallet address` prints two lines on stdout: the Ethereum address, then the Bitcoin address on the network set in
`bitcoin.network`. After the PIN, the card signs 32 random bytes with each key, so it asks for two touches. Each address
is printed as soon as the signature of its key matches, so a device cannot report an address whose key it does not hold.
If the second touch is missed or the Bitcoin proof fails, the Ethereum address stays printed and the exit code is not `0`.
It sends nothing over the network and works offline.

Without a configuration, as on a new computer, the Bitcoin address is the mainnet one. The same holds for a
configuration that cannot be used (the card lost its key, or the file is an older copy, say), with a warning that says
why. `ykwallet btc` stops on such a configuration instead, since it also names the servers.

A card with only one usable key prints only the address of that key, and a warning says what is wrong with the other
slot: it is empty, holds another kind of key or, for the Bitcoin key, signs without a touch. `ykwallet setup` always
writes both keys, so this happens to cards set up before Bitcoin support or changed with another tool. A script can tell
the addresses apart by their start: `0x` for Ethereum, `bc1` or `tb1` for Bitcoin.

## `ykwallet btc balance`

Prints the address, then `Balance  <confirmed> BTC  (<unconfirmed> unconfirmed)`, then one line per unspent output,
largest first: its amount, its outpoint (`txid:vout`), and `[unconfirmed]` when it is not in a block yet. Nothing
is signed.

## `ykwallet btc send`

```sh
ykwallet btc send bc1q… 0.015                 # 0.015 BTC, fee rate from the server's estimate
ykwallet btc send bc1q… max --fee-rate 4      # everything confirmed, minus the fee, at 4 sat/vB
```

After the PIN:

1. The recipient is checked against the configured network before anything is sent: an address of another network
   is refused. Any standard address type of the network can receive.
2. The unspent outputs and fee estimates come from the Esplora server. Only **confirmed** outputs are spent.
   Each output the payment spends is checked against the transaction that made it, also fetched from the server: its id,
   amount and address must match, or nothing is signed. A list that names an output twice is refused.
3. The fee rate is `--fee-rate` (a number of sat/vB, at least 1) or the server's estimate for the 3-block target
   (about 30 minutes). An estimate above 1000 sat/vB is refused: give the rate with `--fee-rate`.
   The amount is in BTC with at most 8 decimals; `max` sends everything confirmed minus the fee, with no change. An amount below the dust limit of the recipient's address type is refused, and change too small to spend goes
   to the fee.
4. The payment is shown on stderr: the recipient in full, the amount, the fee in sat and sat/vB, the change, and the
   number of inputs. A fee that is a large share of the amount, or a rate far above the server's fastest estimate,
   adds a warning line. On signet, a line warns that the key also controls your mainnet address. A warning never refuses:
   a high fee can be what you want.
5. `Sign and send this payment? (y/N)`: only `y` goes on. Anything else stops there, with nothing signed. The card is
   locked while you decide.
6. The user PIN is asked again, since `ykwallet` does not keep it (and once more after a wrong one, while the card has
   tries left). Then **each input needs its own
   touch** (`Touch the YubiKey to sign (2 of 3)`): the card signs one digest per touch, and each input of a SegWit
   transaction has its own digest.
7. Every signature is checked, the fee is recomputed from the signed transaction and must be the one shown, and the
   transaction is broadcast. Its id is shown on stderr first, so it stays on the screen if you press Ctrl+C meanwhile.
   The server must answer with that id, which is then printed on stdout. If the server refuses the payment, the error
   gives its reason. Whether it was refused, failed another way or was interrupted, the payment may still go through, so
   look up the id in a block explorer:
   - It is there: do not send it again.
   - It is still missing after an hour: do not just send it again, since the second payment can spend other bitcoin and
     then both can go through. First send everything to your own address (`ykwallet btc send <your address> max`) and
     wait until that is confirmed. It spends the bitcoin of the first payment too, so that one can no longer go through.
     Then look up the first id once more, and pay again only if it is still missing.

Every transaction signals Replace-By-Fee. There is no command to bump the fee yet ([roadmap](roadmap.md)); since only
the card holds the key, no other tool can sign the replacement either.

**Not supported:** spending an output made by a transaction larger than 1 MiB. ykwallet fetches that transaction to
check the output, and accepts at most 2 MiB of hex. `ykwallet btc send` then stops with an error naming the transaction,
and nothing is signed. It is rare: nodes do not relay such transactions, so a miner has to include one directly. If you
have the seed phrase, another wallet restored from it can spend the output. Until it is spent that way, it also blocks
`max`, and any amount that would use it: the largest outputs are used first.

## Networks and configuration

The configuration of each YubiKey holds the network, `mainnet` or `signet`, and an Esplora server for each. No command changes these
settings yet, so they are the defaults, mainnet and mempool.space:

```json
{
  "bitcoin": {
    "network": "mainnet",
    "esplora": {
      "mainnet": "https://mempool.space/api",
      "signet": "https://mempool.space/signet/api"
    }
  }
}
```

The URL rules, the timeout and the response size limit are the ones [Network services](services.md) describes
for the Safe services; no API key is sent to Esplora.

## What the commands trust

- **The Esplora server can lie, but not make you overpay unseen.** ykwallet checks the amount of each output it
  spends against the transaction that made it, whose hash must be the output's id, so the server cannot change an
  amount. The fee shown is computed by ykwallet from those amounts and checked again after signing.
- **Fee estimates come from the same server.** The rate warning compares the fee with that server's own estimates,
  so a server that inflates every estimate raises the default fee without tripping it, up to the 1000 sat/vB limit;
  only the warning for a fee that is a large share of the amount still fires. Read the sat/vB on the confirm screen
  against a source you trust, or set it yourself with `--fee-rate`.
- **The server sees your address**, and the IP address you ask from, like any block explorer you look it up on.
- **What is shown is what is signed.** The confirm screen is drawn from the same plan the transaction is built from.
