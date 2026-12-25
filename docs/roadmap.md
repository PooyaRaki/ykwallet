# Roadmap

Planned work, not yet built. Order is not a commitment.

## Bitcoin: PSBT signing

Sign a Bitcoin transaction built elsewhere (Sparrow, Electrum, or `ykwallet` on an online machine) on an offline
machine. `ykwallet btc sign <file.psbt>` would decode the PSBT, show what it spends and where it sends, sign the inputs
that belong to the card's key, and write the signed PSBT back. The send flow already builds and signs with
`@scure/btc-signer`, which reads and writes PSBTs, so this is mostly a new command and its display.

## Bitcoin: fee bumping

Every send signals Replace-By-Fee, so a transaction stuck with too low a fee can be replaced by one paying more.
Only the card holds the key, so only ykwallet can sign that replacement. `ykwallet btc bump <txid> [--fee-rate
<sat/vB>]` would rebuild the transaction with the same inputs and a higher fee (taken from the change), show the old
and new fee, and broadcast it.

## Ethereum: its own command group

Bitcoin lives under `ykwallet btc`. Ethereum should get the same shape: an `ykwallet eth` group holding what is
Ethereum-only today, such as `ykwallet eth address` and `ykwallet eth safe sign|fetch|push`, so the top level keeps only
what every chain shares (`setup`, `config`, `--help`, `--version`). It is a move of routes and folders, with old
spellings refused and pointing to the new ones.
