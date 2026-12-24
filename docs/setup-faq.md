# Setup FAQ

Errors `ykwallet setup` can stop with, what they mean, and how to fix them. Setup prints each error as one `Error: …` line
on stderr and exits with code `1`. Unless the answer says otherwise, nothing was written to the card.

- [`SCardEstablishContext error: Access denied.(0x8010006a)`](#scardestablishcontext-error-access-denied0x8010006a)
- [`No YubiKey found. Run: gpgconf --kill scdaemon`](#no-yubikey-found-run-gpgconf---kill-scdaemon)
- [`This command must be run on an interactive terminal (stdin is not a TTY)`](#this-command-must-be-run-on-an-interactive-terminal-stdin-is-not-a-tty)
- [`Usage: ykwallet setup`](#usage-ykwallet-setup)
- [`Firmware … is vulnerable to EUCLEAK (YSA-2024-03)`](#firmware--is-vulnerable-to-eucleak-ysa-2024-03)
- [`The YubiKey was reset: every OpenPGP key on it is gone …`](#the-yubikey-was-reset-every-openpgp-key-on-it-is-gone-)
- [`The card reset stopped before anything was deleted …`](#the-card-reset-stopped-before-anything-was-deleted-)
- [`Setup aborted by user` after `Wipe the card now?`](#setup-aborted-by-user-after-wipe-the-card-now)
- [`The YubiKey in reader "…" is not the one selected (serial changed)`](#the-yubikey-in-reader--is-not-the-one-selected-serial-changed)
- [`Setup stopped at the …`](#setup-stopped-at-the-)

## `SCardEstablishContext error: Access denied.(0x8010006a)`

**Cause:** `pcscd` refused to talk to setup. On most Linux distributions, `pcscd` asks polkit whether a process may
use smart cards, and the default policy allows this only from a local, active session (a login at the machine's own
screen). Sessions over SSH, from a VS Code remote window, or from another headless login are refused.

**Check:** run this in the same terminal you run setup from.

```sh
pkcheck --action-id org.debian.pcsc-lite.access_pcsc --process $$
```

If it prints `Not authorized.`, polkit is the cause.

**Fix:** use one of these.

- Run `ykwallet setup` from a terminal on the machine's own screen.
- Add a polkit rule that lets your user use `pcscd` from any session:

  ```sh
  sudo tee /etc/polkit-1/rules.d/49-pcscd-$USER.rules >/dev/null <<EOF
  polkit.addRule(function(action, subject) {
      if ((action.id == "org.debian.pcsc-lite.access_pcsc" ||
           action.id == "org.debian.pcsc-lite.access_card") &&
          subject.user == "$USER") {
          return polkit.Result.YES;
      }
  });
  EOF
  sudo systemctl restart polkit pcscd
  ```

  Run the `pkcheck` command again: it must print nothing. For several users, create a group (for example `scard`),
  add them to it, and test `subject.isInGroup("scard")` in the rule instead of `subject.user`.

> [!WARNING]
> Do not start `pcscd` with `--disable-polkit`. That lets every user and process on the machine use the card.

## `No YubiKey found. Run: gpgconf --kill scdaemon`

**Cause:** no YubiKey showed up in time. Usually GnuPG's `scdaemon` holds the card exclusively, or the YubiKey is not
plugged in, or its CCID (smart card) interface is turned off.

**Fix:**

1. Run `gpgconf --kill scdaemon`, then run setup again.
2. Check that the YubiKey is plugged in and that `pcscd` is running: `systemctl status pcscd.socket`.
3. Check that CCID is on: `ykman info` must list `OpenPGP` as enabled over USB.

## `This command must be run on an interactive terminal (stdin is not a TTY)`

**Cause:** setup reads PINs with echo off, so it needs a real terminal. Input was piped or redirected
(`echo … | ykwallet setup`, `ykwallet setup < file`), or it was started from a tool with no terminal.

**Fix:** run `ykwallet setup` directly in a terminal. Redirecting stdout (`ykwallet setup > address.txt`) is fine.

## `ykwallet setup must write to a terminal, but its stderr is redirected to a file or pipe`

**Cause:** stderr was redirected (`ykwallet setup 2> log.txt`, `ykwallet setup 2>&1 | tee …`) or captured by a tool. Setup
shows the seed phrase on stderr, so it would land in that file or pipe. Setup stops before it talks to any card.

**Fix:** run `ykwallet setup` directly in a terminal without redirecting stderr. Redirecting stdout is fine:
`ykwallet setup > address.txt` writes only the address there.

## `Usage: ykwallet setup`

**Cause:** setup was given an argument. It takes none.

**Fix:** run `ykwallet setup` on its own.

## `Firmware … is vulnerable to EUCLEAK (YSA-2024-03)`

**Cause:** the YubiKey's firmware is older than 5.7. Those versions leak the private key to an attacker with physical
access and lab equipment ([YSA-2024-03](https://www.yubico.com/support/security-advisories/ysa-2024-03/)). YubiKey
firmware cannot be upgraded.

**Fix:** use a YubiKey with firmware 5.7 or later. `ykman info` shows the version.

## `The YubiKey was reset: every OpenPGP key on it is gone …`

**Cause:** the admin PIN was blocked, either by a wrong last try in this run (after the red warning) or before setup
started (and you answered `y` to `Wipe the card now?`). Setup wiped the card's OpenPGP app: every OpenPGP key on it is
deleted, the PINs are the factory defaults (`123456` and `12345678`) and PIN hashing (KDF) is off.

**Fix:** run `ykwallet setup` again to set up the blank card; it turns PIN hashing back on. If the old key was a Safe owner, the Safe has lost that
signer: replace it with the new address, or, if it was made with option 1, put it back with option 3 (restore from its
seed phrase and passphrase).

## `The card reset stopped before anything was deleted …`

**Cause:** setup blocks the user PIN with random PINs before the wipe, as `ykman openpgp reset` does, and the card did
not answer as expected. The card is unchanged: the key is still on it and the admin PIN is still blocked.

**Fix:** run `ykwallet setup` again to retry. If it stops again, wipe the card with `ykman openpgp reset`.

## `Setup aborted by user` after `Wipe the card now?`

**Cause:** the admin PIN is blocked and you did not answer `y`, so nothing was changed.

**Fix:** the card cannot be set up until it is wiped. Run setup again and answer `y`, or wipe it yourself with
`ykman openpgp reset`.

## `The YubiKey in reader "…" is not the one selected (serial changed)`

**Cause:** the card in that reader changed between listing and opening the session, for example because a YubiKey was
unplugged and another plugged in.

**Fix:** leave the YubiKeys plugged in and run setup again.

## `These 24 words are not a valid seed phrase …`

**Cause:** with option 3, the 24 words you typed are all in the BIP-39 list, but their checksum is wrong: a word is
mistyped as another word of the list, two words are swapped, or a word is missing. Nothing was written to the card.

**Fix:** check the paper and run `ykwallet setup` again, typing the words in order. Setup never says which word is wrong,
so that no word of your phrase is shown.

## `Gave up after 3 failed attempts: That word is wrong`

**Cause:** with option 3, one word was typed 3 times in a row as something that is not in the BIP-39 English list. Words
must match exactly, in lower case, and be at most 8 letters. Nothing was written to the card.

**Fix:** run `ykwallet setup` again and type that word as it is on the paper, in lower case.

## `Setup stopped at the …`

**Cause:** a write to the card failed partway. The rest of the message names the step and what state the PINs are in.
If the card did not confirm the step, for example because it was unplugged, the message gives the PINs for both cases.

**Fix:** read the whole message. If the key is already on the card, or the message gives two cases, see
[When something goes wrong](setup.md#when-something-goes-wrong). If the import or generation itself failed, see step 9
of the [setup steps](setup.md#steps).
