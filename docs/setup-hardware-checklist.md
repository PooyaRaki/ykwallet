# `ykwallet setup` hardware checklist

Run this by hand on a **spare** YubiKey (firmware 5.7 or later) before you use `ykwallet setup` for a real key. The unit
tests use a fake card; only this list shows how a real card behaves. Do not use `ykwallet setup` for a real key until
item 1 has passed.

Use a clean, offline machine, and only throw-away seeds, addresses and PINs. Stop scdaemon first
(`gpgconf --kill scdaemon`). Note the card's serial and make sure only the spare YubiKey is connected.

Before each item, reset the card with `ykman openpgp reset` (this erases the OpenPGP application, so do it only on the
spare). Item 3 is the exception: it starts, without a reset, from the state item 2 left.

At the question "Where should the key be created?", answer `1` (on this computer) in items 1 to 5, and `2` (on the
YubiKey) in item 6.

## 1. The admin PIN after the KDF is turned on

The tool assumes that after PUT DATA `F9` (KDF-DO) both PINs are the factory defaults, so the admin PIN is `12345678`;
right after the write it checks that PIN, hashed with the new KDF. Nothing has confirmed this on hardware.

1. Reset the card. Set a **non-default** admin PIN with gpg (`gpg --card-edit`, `admin`, `passwd`, option 3). Write
   it down.
2. Run `ykwallet setup`. It turns the KDF on without asking; answer the other questions as you like. Type the
   non-default admin PIN when asked. Choose new PINs.
3. Expected if the assumption is right: setup completes, prints the address, exits `0`. `gpg --card-status` shows
   `KDF setting ......: on`, and the new admin and user PINs both work (for example, change one with `gpg`).
4. If the admin PIN check right after the "Turning on PIN hashing (KDF)…" line fails, the assumption is wrong. Stop:
   do not retry, since each try uses up one admin PIN try. Note the error line, reset the spare card, and report it.
   Do not use `ykwallet setup` with the KDF on this firmware.

Record the result here before going on: the admin PIN is the factory default after the KDF write: yes / no.

## 2. An empty card

1. Reset the card. Run `ykwallet setup`, choose option `1` and type a passphrase. Setup says the KDF will be turned
   on, the PIN made valid for one signature only and the touch policy set to fixed, without asking. Choose new PINs
   when asked (both are required).
2. Expected: the card is listed as `empty signature slot`, no overwrite question appears, and the Ethereum and
   Bitcoin addresses each appear once, in a box. No policy reminder is printed.
3. `gpg --card-status` shows a signature key fingerprint (not all zeros), the key attributes `secp256k1`,
   `Signature PIN ....: forced` and `KDF setting ......: on`, and `ykman openpgp info` shows the signature touch
   policy as `Fixed`.
4. `ykwallet safe sign` with a test transaction signs, and the signature recovers to the address setup printed. Compare
   the address with `ykwallet safe sign`'s key list.

## 3. A card that already holds a key, touch `fixed`

1. Put a key on the card with touch `fixed` (item 2 leaves the card in this state).
2. Run `ykwallet setup`. Expected: the card is listed as `key on the card` (no address), setup shows the
   overwrite warning, which names the slot but not the address, and any answer other than `overwrite` aborts with
   exit code `1` and nothing written (check with `gpg --card-status`). An empty line or a prefix of `overwrite`
   gives `Setup aborted by user`; other text gives an invalid-answer error.
3. Run it again and type `overwrite`. Expected: either the new key is imported and the address printed, or the
   import fails with an `Error:` line that names the step. Which one is the finding: the code does not yet know whether
   a `fixed` policy blocks a key import. Record the outcome and, if the import fails, whether setup said so clearly
   and whether the old key is still on the card.
4. If the import worked, run `ykman openpgp info`. Expected: the touch policy of the signature and the authentication key
   is `Fixed`, and `ykwallet address` does not list the card as unavailable. Replacing a key turns its touch policy off,
   so this shows that setup set it again. Repeat steps 3 and 4 with option `3` (restore).

## 4. The seed restores the same address, in a wallet and on a card

1. Reset the card and run `ykwallet setup` with a passphrase. Write the 24 words on paper and note the passphrase.
2. In a wallet that supports a BIP-39 passphrase (for example a hardware wallet or MetaMask with an extra word),
   restore from the 24 words and the passphrase, at the path `m/44'/60'/0'/0/0`. The first Ethereum address must equal
   the address setup printed.
3. Restore from the 24 words **without** the passphrase: the address must differ.
4. Wipe the card (or take a second spare YubiKey), run `ykwallet setup`, choose option `3` and type the same 24 words and
   passphrase. Expected: each letter of a word shows as `*`, the passphrase shows nothing, and the printed address equals
   the one from step 1. `ykwallet safe sign` with a test transaction signs, and the signature recovers to that address.
5. Run option `3` again with one word swapped for another word of the list. Expected: setup stops with
   `These 24 words are not a valid seed phrase …` before asking for the passphrase, and nothing is written.

## 5. Unplug during "Importing the key…"

1. Reset the card. Run `ykwallet setup` and, as soon as the line `Importing the key…` appears, unplug the YubiKey.
2. Expected: setup tries the import 3 times, without asking, then an `Error:` line says that no key was written and
   the seed you wrote down is on no card. Exit code `1`, no address on stdout.
3. Plug the card back in and run `gpg --card-status`. Record what state the slot is in (empty, an unreadable key, or a
   key with an all-zero fingerprint), and whether `ykwallet safe sign` lists the card: a key that did land is listed with its
   address, though setup said no key was written. Then run setup again: it must succeed on that card.

## 6. A key generated on the YubiKey

1. Reset the card. Run `ykwallet setup`, answer `2` at "Where should the key be created?", and `y`
   to "Generate the key on the YubiKey? It cannot be backed up.". Choose new PINs when asked.
2. Expected: no passphrase question and no seed screen. The progress shows `Generating the key on the YubiKey…`, the
   Ethereum and Bitcoin addresses each appear once, in a box, and the exit code is `0`.
3. `gpg --card-status` shows the key attributes `secp256k1` for the signature key and a signature key fingerprint
   (not all zeros). The encryption and authentication slots are as they were.
4. `ykwallet safe sign` with a test transaction signs, and the signature recovers to the address setup printed.
5. Put a key on the card with touch `fixed` (item 2), then run `ykwallet setup` again, type `overwrite`, and answer
   `2`. Record whether the card accepts GENERATE under touch `fixed`, or whether setup fails with an `Error:` line that
   names the key generation (and, if so, whether the old key is still on the card).
6. Reset the card. Run `ykwallet setup` with option `2` and, as soon as `Generating the key on the YubiKey…` appears,
   unplug the YubiKey. Expected: setup tries the generation 3 times, without asking, then says it did not finish,
   exit code `1`, no address on stdout. Plug the card back in and record what `gpg --card-status` and `ykwallet safe sign`'s key list
   show (no key, or a new key). Then run setup again: it must succeed on that card.

## 7. Turning on the KDF on a card that already holds a key

`ykwallet safe sign` tells the owner of a card without the KDF to turn it on with `gpg`. The tool assumes this keeps the key in
the signature slot and only resets the PINs. Nothing has confirmed this on hardware.

1. Reset the card. Put a key on it with gpg, for example `gpg --card-edit`, `admin`, `generate`, or a throw-away key
   with `keytocard`. Note the signature key fingerprint from `gpg --card-status`.
2. Turn on the KDF: `gpg --card-edit`, `admin`, `kdf-setup`. It asks for the admin PIN; nothing changes without it.
3. Expected: `gpg --card-status` shows `KDF setting ......: on` and the same signature key fingerprint. The PINs are
   now the factory defaults: set new ones right away with `passwd`.
4. If the fingerprint is gone or changed, the assumption is wrong: the advice in `ykwallet safe sign` would cost a key. Note it
   and report it.

## 8. The wipe after a blocked admin PIN

The tool assumes a YubiKey accepts TERMINATE DF once the admin PIN is blocked (after the user PIN is blocked too, as
`ykman` does), and comes back blank after ACTIVATE FILE. Nothing has confirmed this on hardware.

1. Reset the card and run `ykwallet setup` once with option `1`, so the card holds a key. Note its address.
2. Run `ykwallet setup` again. At the admin PIN prompt type wrong PINs: the tries left go down, and before the last one a
   red box warns that a wrong PIN wipes the card. Type a wrong one.
3. Expected: `Wiping the OpenPGP app of the YubiKey…`, then one `Error:` line saying the YubiKey was reset, exit code
   `1`. `ykman openpgp info` shows PIN tries `3/3/3` (or `3/0/3` without a reset code) and no signature key.
4. Block the admin PIN again with `gpg --card-edit`, `admin`, `passwd`, option 3 and three wrong PINs. Run `ykwallet setup`:
   the red box appears at once with `Wipe the card now? (y/N)`. Answer `n`: nothing changes. Run it again and answer
   `y`: the card is wiped as in step 3.
5. Run `ykwallet setup` a last time: it must set the blank card up normally.
6. Store an API key with `ykwallet config api-key`, then block the admin PIN and let setup wipe the card as in step 4.
   Expected: a line says the old configuration was deleted, and `config-<serial>.json` is gone. After the next setup,
   `ykwallet btc balance` works with the defaults.
7. Store an API key again, then run `ykman openpgp reset` and `ykwallet setup`. Expected: `ykwallet btc balance` stops and
   names the file, `ykwallet config api-key` offers to start over, and after `y` both work.

## 9. The PC/SC transport, on each operating system

The tool calls the system PC/SC library through `node:ffi`, with a separate struct layout per operating system. CI
tests the layouts byte for byte and binds the library on Linux, macOS and Windows, but has no card to talk to, so run
this item on all three before a release.
It writes no key, PIN or setting to the card.

1. Run `ykwallet safe sign "$(cat tx.json)"` with the spare YubiKey plugged in. Expected: the YubiKey is listed, the PIN
   is asked, then the transaction is shown, and no `ExperimentalWarning` appears.
2. Sign: type `sign`, the PIN again, and touch the key. Expected: a 65-byte signature on stdout.
3. Run it again and press Ctrl+C while it waits for the touch. Expected: within 2 seconds (the card reset waits for the
   pending command, at most that long) the terminal is restored and the exit code is `130`.
4. Run it with no YubiKey plugged in, and plug it in while it waits. Expected: it is found.
5. Linux only: stop the service (`sudo systemctl stop pcscd.socket pcscd`) and run it. Expected: one `Error:` line that
   says how to start pcscd. Start the service again.

## 10. An update, on each operating system

From the second release on. It needs no YubiKey.

1. Install the previous release with `npm install --global ykwallet@<previous version>`.
2. Run `ykwallet update` and press Enter. Expected: nothing is installed, and the exit code is `1`.
3. Run it again and answer `y`. Expected: npm's output, then `Updated ykwallet from … to …`, and `ykwallet --version`
   prints the new version.
4. Run it once more. Expected: it says ykwallet is up to date, without a question.

## 11. A card with a Resetting Code

Setup replaces a Resetting Code by a random one. That write has only been tested with a fake card.

1. Reset the card and run `ykwallet setup` with option `1`, so PIN hashing (KDF) is on. Then set a Resetting Code:
   `gpg --card-edit`, `admin`, `passwd`, option 4. Note it. The second number of the `PIN retry counter` in
   `gpg --card-status` is then not 0.
2. Run `ykwallet setup` again and type `overwrite`. Expected: the card settings say that the Resetting Code will be
   replaced, the progress shows `Replacing the Resetting Code with an unknown one…`, and setup completes with exit
   code `0`.
3. Try the old code: `gpg --card-edit`, `unblock`. Expected: the card refuses it, and the new user PIN still works.
4. If setup stops at the Resetting Code, note the error line, reset the spare card, and report it.

## 12. The PIN before every command

The card session is held for a whole command, and reset before a review. That has only been tested with a fake card.

1. Run `ykwallet btc balance` and press Ctrl+C at the PIN prompt. Expected: no address, balance or network name was shown.
2. Run it again with the PIN. Expected: one PIN, then the balance.
3. Run `ykwallet safe fetch 0x<safeTxHash>` with a card without a configuration. Expected: one PIN, also when
   it asks for the Queue Service and the Transaction Service and saves them.
4. Run `ykwallet safe sign`, and at the `sign` prompt wait 5 minutes, then go on. Expected: the PIN is asked again, and
   the signature is made with that one entry, also when you then push it and it asks for the Queue Service.
5. Run it again with the transaction you pushed in step 4. Expected: one PIN, then the transaction and the same signature,
   without a `sign` prompt, a second PIN, a touch or a push question.
6. Run it with another transaction, and at the `sign` prompt swap the YubiKey for another one. Expected: the other one
   is refused, and never asked for its PIN.
7. With two YubiKeys, repeat step 3 with the second. Expected: each has its own `config-<serial>.json`, and the first
   still opens.
8. Run `ykwallet btc send` with a small amount on signet or mainnet. Expected: the PIN at the start, the PIN again after `y`,
   and one touch per input.
9. Run it again and unplug the YubiKey right after the last touch. Expected: the transaction id is still printed, with exit
   code `0`. Note whether a warning says the YubiKey could not be locked.
10. Run `ykwallet address`, on a card with a configuration for mainnet and on one without. Expected: one PIN, the
    Ethereum address after the first touch, the Bitcoin address after the second, the same as setup printed.
11. Run it again, touch once, and let the second touch time out. Expected: the Ethereum address stays printed, then an
    error, and the exit code is `1`.

## 13. A blocked user PIN

Unblocking the user PIN has only been tested with a fake card.

1. Set up a card with `ykwallet setup`, then run `ykwallet address` and type three wrong PINs. Expected: the last error
   says to run `ykwallet config unblock-pin`.
2. Run `ykwallet config unblock-pin`. Type a wrong admin PIN, then the right one, then a new user PIN twice. Expected: the
   tries left go down by one, then it says the user PIN is unblocked, with exit code `0`.
3. Run `ykwallet address` with the new PIN. Expected: the same address as before. A configuration saved before still opens.
4. Run `ykwallet config unblock-pin` again. Expected: the list shows the card as unavailable since its user PIN is not
   blocked, and it asks for no PIN.

## Result

| Item                                   | Passed | Notes |
| -------------------------------------- | ------ | ----- |
| 1. Admin PIN after the KDF             |        |       |
| 2. Empty card, all settings off and on |        |       |
| 3. Card with a key and touch `fixed`   |        |       |
| 4. The seed restores the same address  |        |       |
| 5. Unplug during the key import        |        |       |
| 6. A key generated on the YubiKey      |        |       |
| 7. KDF on a card that holds a key      |        |       |
| 8. Wipe after a blocked admin PIN      |        |       |
| 9. PC/SC transport: Linux              |        |       |
| 9. PC/SC transport: macOS              |        |       |
| 9. PC/SC transport: Windows            |        |       |
| 10. Update: Linux                      |        |       |
| 10. Update: macOS                      |        |       |
| 10. Update: Windows                    |        |       |
| 11. A card with a Resetting Code       |        |       |
| 12. The PIN before every command       |        |       |
| 13. A blocked user PIN                 |        |       |

Only when every item has passed, use `ykwallet setup` for a real key.
