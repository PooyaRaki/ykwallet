# Setting up a YubiKey

`ykwallet setup` puts two secp256k1 keys on a YubiKey's OpenPGP card (new ones, or ones restored from their seed
phrase), turns on the card settings the signing commands need, and prints both addresses:

- the **Ethereum** key, `m/44'/60'/0'/0/0`, in the OpenPGP **signature** slot, for `ykwallet address` and `ykwallet safe`;
- the **Bitcoin** key, BIP-84 `m/84'/0'/0'/0/0`, in the OpenPGP **authentication** slot, for `ykwallet address` and
  `ykwallet btc` ([Bitcoin](btc.md)).

With a seed phrase, one phrase restores both, in ykwallet or in any standard wallet. Generated on the YubiKey, each
slot makes its own key and neither can be backed up. A card set up before ykwallet had Bitcoin has an empty
authentication slot: run setup again with your phrase (option 3) to add the Bitcoin key; the Ethereum address stays
the same.

> [!IMPORTANT]
> Setup uses only the OpenPGP application. It **replaces the OpenPGP authentication key**, so an SSH or GPG
> authentication key kept there is lost (setup names it and asks you to type `overwrite` first), and the wipe it offers for a blocked admin PIN resets the whole OpenPGP
> application (every OpenPGP key, for SSH, GPG or anything else). The PIV application (smart-card login on macOS or
> Windows, for example) is never touched.

> [!WARNING]
> `ykwallet setup` is the only command that **writes keys and card settings**, and only it and
> `ykwallet config unblock-pin` set a PIN. Read
> [Seed-backed keys](../SECURITY.md#seed-backed-keys) first, and pass the [hardware checklist](setup-hardware-checklist.md) on a spare YubiKey before you use it for a real
> key.

Run it with no arguments, in an interactive terminal, on a clean, offline machine.

## Where the key is created

| Option                  | Backup                                                                      | Trade-off                                                    |
| ----------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **1. On this computer** | A 24-word seed phrase on paper. It restores the key if the YubiKey is lost. | Anyone who gets the words can sign without the YubiKey.      |
| **2. On the YubiKey**   | None. The keys never leave the card.                                        | Lose the YubiKey and every account of its keys goes with it. |
| **3. Restore**          | The 24 words and passphrase you already have, from an earlier option 1.     | The same as option 1: the words and passphrase can sign.     |

Option 3 is for getting the same keys back on a card, for example after a blocked PIN wiped the YubiKey, or on a
new YubiKey after the old one was lost. It prints the same address as before only if the words and the passphrase are
the ones used when the key was made.

## Steps

Nothing is written to the card before step 9, except the wipe described in steps 2 and 6. The admin PIN check in
step 6 changes only the card's counter: each wrong PIN uses up one of its tries.

1. **Pick a card.** Setup lists the connected YubiKeys, reading them only; an empty slot shows as
   `empty signature slot`. Pick one by number, or confirm the only one with `y`.
2. **Check the card.** It opens an exclusive session, checks the serial again, and refuses firmware older than 5.7. If
   the admin PIN is already blocked, a red box warns that the card can only be used again once its OpenPGP app is
   wiped, which deletes every OpenPGP key on it (signature, encryption and authentication) and puts both PINs back to
   the factory values. The box names the Ethereum and the Bitcoin key when the card holds them.
   `Wipe the card now? (y/N)`: only `y` wipes; `n`, Enter or any other key stops with nothing changed. A wipe also
   turns PIN hashing (KDF) off; the next setup run turns it back on. The card also
   loses the key of its [configuration](services.md#the-encrypted-configuration), so setup deletes that file.
   After a wipe setup stops: run it again to set up the blank card.
3. **Confirm an overwrite.** If either slot holds a key, setup names each and warns that they are destroyed for good:
   the Ethereum key (accounts that depend on it are lost, on every EVM chain) and the Bitcoin key (its bitcoin is
   lost), both unless you keep the seed phrase, or another key in the authentication slot, such as an SSH key. Type
   `overwrite` to go on; anything else aborts.
4. **Choose where the key comes from:** `1`, `2` or `3` from the table above. There is no default.
5. **See the card settings.** Nothing is asked and nothing can be declined, for a new, restored or card-made key: setup
   always turns on PIN hashing (KDF), always sets a new admin PIN and a new user PIN, always replaces a
   Resetting Code on the card by a random one that is not kept, always makes the PIN valid for one
   signature only, so every signature asks for the PIN, and always sets touch `fixed` on both keys, so every signature
   needs a touch (it cannot be turned off without deleting the key). Replacing a key turns its touch policy off, so setup
   sets it again even on a card that already had it.
6. **Enter the PINs.** Type the admin PIN. The card checks it at once: a wrong PIN is asked again, with the tries the
   card reports. The count is kept by the card, so closing setup does not give you new tries; only a correct PIN
   restores them. Before the last try a red box warns that a wrong PIN wipes the card, and the prompt follows with no
   further question. If that PIN is wrong too, setup wipes the card's OpenPGP app at once (as in step 2) and stops.
   Ctrl+C at the prompt leaves the card as it is. Setup then asks for a new admin
   PIN (8 to 127 bytes, not `12345678`) and a new user PIN (6 to 127 bytes, not `123456`), both always required. The old
   user PIN is not needed. A refused entry (wrong length, a mismatch, a factory PIN) is asked again at
   once, up to 3 attempts; such an entry does not use up a card try.
7. **Enter the passphrase (option 1).** It is required: there is no way to skip it. It is never stored, not even on
   the card: without it the 24 words are useless, and if you forget it the backup is worthless. Keep it apart from the
   paper. Printable ASCII, 1 to 256 bytes, typed twice.
8. **Back up or confirm.**
   - Option 1: write the 24 words on paper, in order, then type `done`. Never type them into a computer (except into
     `ykwallet setup` option 3, to restore the key) or photograph them. The screen and scrollback are then cleared.
   - Option 2: answer `y` to `Generate the key on the YubiKey? It cannot be backed up.`; anything else aborts.
   - Option 3: type the 24 words in order, one per prompt (`Word 3 of 24:`). Each letter you type shows as `*`, and
     backspace removes the last one. A word that is not in the BIP-39 English list (it must match exactly, in lower
     case) is asked again, up to 3 attempts. Once all 24 are in, setup checks the phrase: if its checksum is wrong,
     setup stops before writing anything. Then type the passphrase you used when the key was made, twice; nothing
     you type there is shown. A different passphrase gives a different address, without an error.
9. **Write the card.** Setup turns on the KDF, sets the PINs, replaces a Resetting Code the card came with by a random one
   that is not kept, and sets the PIN rule first, so no key is written to a card without them.
   Then it imports or generates the Ethereum key and the Bitcoin key and sets touch `fixed` on both, as one step, trying again by itself if a write fails (up to 3 attempts). Last, it reads both public keys and every security
   setting back and checks them. If every import attempt fails before the Ethereum key is in, no key was
   written: with option 1, destroy the paper; with option 3, keep it, since it is still your backup. If the Ethereum
   key went in but the Bitcoin key did not, keep the paper either way and run setup again with option 3. If every generation attempt fails, the card may hold no key or a new one: run setup again before using it.
10. **Get the addresses.** ✅ Setup prints the Ethereum address, then the Bitcoin address. The Ethereum key is
    multichain: its address is the same on every EVM-compatible chain. Option 3: check that they are the addresses you
    already have; if they are not, a word or the passphrase differs, so do not use the card.

With option 1 or 3, keep the paper (and the passphrase, apart from it) safe: anyone who has both can sign as this owner
without the YubiKey.

In a terminal, each address is shown once, in its box. When stdout is redirected, only the two addresses go to it,
Ethereum then Bitcoin, one per line, so `ykwallet setup > addresses.txt` works. Exit codes are the same as for
[`ykwallet safe sign`](sign.md#exit-codes).

## When something goes wrong

- **Setup stops with an error:** look it up in the [setup FAQ](setup-faq.md).
- **A security setting could not be turned on**, or reads back off: setup prints no address, only one `Error:` line naming
  the setting, and exits `1`. The keys may be on the card, but do not use it: keep your seed phrase, if you have one, and
  run setup again.
- **A fingerprint or a generation time fails:** the keys and every security setting are on the card. Setup prints the
  addresses and one `Error:` line naming the step, then exits `1`.
  - Fingerprint failed: `ykwallet safe sign` still works, but `gpg` and `ykman` show the slot as empty (or with the old
    fingerprint of a replaced key). Running setup again makes a new key and a new address with options 1 and 2, and
    puts back the same key and address with option 3.
  - Generation time failed: cosmetic only.
- **The card is unplugged while setup changes a PIN:** setup cannot know if the change went through, so the error names
  the PINs for both cases. After the PIN hashing step they can be the factory ones, `123456` and `12345678`. Run
  setup again and type the admin PIN of each case once. Each wrong one uses up a try, and the last wrong try wipes the
  card's OpenPGP app and every key on it (see step 6). To keep the key that is on the card, see
  [Keep the old key](#keep-the-old-key) instead.
- **Interrupted** (Ctrl+C, SIGTERM or SIGHUP) before the key step: setup exits at once and does not say which PINs are
  set. Only a wipe runs to its end first. If setup had not started writing the card, nothing changed. Otherwise each PIN
  is the old one, the factory one or the new one. No key was written, so a key from before is still on the card, maybe
  with a factory PIN, and an old Resetting Code may still work. Run setup again soon, or see
  [Keep the old key](#keep-the-old-key) if you want that key back. Type the new admin PIN first. If PIN hashing was off
  before this run, try the factory one next; if it was already on, skip it, since setup did not reset the PINs. Type the
  old one last. If you are not sure of it, stop: a third wrong PIN wipes the card.
- **Interrupted** (Ctrl+C, SIGTERM or SIGHUP) while the key is imported or generated: the signal waits until
  both keys are written and require a touch, then setup exits `130` (`143`, `129`) without printing the addresses. The new keys are on the card,
  and `ykwallet address` proves them and prints their addresses. With option 2 the old keys are gone, so check those
  addresses before you rely on the card.

### Keep the old key

Running setup again replaces the key on the card. A key from a seed phrase comes back with option 3, but a key made on
the card has no backup. If setup stopped before the key step and you want to keep that key, do not run setup again. Set
new PINs with `gpg --card-edit`, then `admin` and `passwd`: option 3 for the admin PIN, then option 2 for the user PIN,
which needs only the admin PIN. The current admin PIN is one of those named above, and wrong tries count here too: after
three the admin PIN is blocked.
