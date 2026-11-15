# Setup FAQ

Errors `yarn setup` can stop with, what they mean, and how to fix them. Setup prints each error as one `Error: …` line
on stderr and exits with code `1`. Unless the answer says otherwise, nothing was written to the card.

- [`SCardEstablishContext error: Access denied.(0x8010006a)`](#scardestablishcontext-error-access-denied0x8010006a)
- [`No YubiKey found. Run: gpgconf --kill scdaemon`](#no-yubikey-found-run-gpgconf---kill-scdaemon)
- [`This command must be run on an interactive terminal (stdin is not a TTY)`](#this-command-must-be-run-on-an-interactive-terminal-stdin-is-not-a-tty)
- [`Usage: yarn setup`](#usage-yarn-setup)
- [`Firmware … is vulnerable to EUCLEAK (YSA-2024-03)`](#firmware--is-vulnerable-to-eucleak-ysa-2024-03)
- [`The admin PIN is blocked; the card can only be reset (outside this tool)`](#the-admin-pin-is-blocked-the-card-can-only-be-reset-outside-this-tool)
- [`… failed (SW=63Cx: wrong PIN, n tries left)`](#-failed-sw63cx-wrong-pin-n-tries-left)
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

- Run `yarn setup` from a terminal on the machine's own screen.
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
(`echo … | yarn setup`, `yarn setup < file`), or it was started from a tool with no terminal.

**Fix:** run `yarn setup` directly in a terminal. Redirecting stdout (`yarn setup > address.txt`) is fine.

## `Usage: yarn setup`

**Cause:** setup was given an argument. It takes none.

**Fix:** run `yarn setup` on its own.

## `Firmware … is vulnerable to EUCLEAK (YSA-2024-03)`

**Cause:** the YubiKey's firmware is older than 5.7. Those versions leak the private key to an attacker with physical
access and lab equipment ([YSA-2024-03](https://www.yubico.com/support/security-advisories/ysa-2024-03/)). YubiKey
firmware cannot be upgraded.

**Fix:** use a YubiKey with firmware 5.7 or later. `ykman info` shows the version.

## `The admin PIN is blocked; the card can only be reset (outside this tool)`

**Cause:** the admin PIN (PW3) was entered wrong too many times. Setup needs it to write the key.

**Fix:** reset the OpenPGP application with `ykman openpgp reset`. This deletes every OpenPGP key on the card and sets
the PINs back to their defaults (`123456` and `12345678`). Then run setup again.

## `… failed (SW=63Cx: wrong PIN, n tries left)`

**Cause:** the admin PIN you typed is wrong. The message says how many tries are left.

**Fix:** run setup again with the right admin PIN. With one try left, setup asks you to type `yes` before it sends the
PIN; a further wrong PIN blocks it (see the
[previous question](#the-admin-pin-is-blocked-the-card-can-only-be-reset-outside-this-tool)).

## `The YubiKey in reader "…" is not the one selected (serial changed)`

**Cause:** the card in that reader changed between listing and opening the session, for example because a YubiKey was
unplugged and another plugged in.

**Fix:** leave the YubiKeys plugged in and run setup again.

## `Setup stopped at the …`

**Cause:** a write to the card failed partway. The rest of the message names the step and what state the PINs are in.

**Fix:** read the whole message. If the key is already on the card, see
[When a later step fails](../README.md#when-a-later-step-fails). If the import or generation itself failed, see step 9
of the [walkthrough](../README.md#walkthrough).
