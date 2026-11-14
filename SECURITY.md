# Security

This tool signs Safe transactions with the OpenPGP signature key of a YubiKey. A signature it produces can move
everything the Safe holds, so this document says what the tool protects against, what it does not, and how to set up
the card.

## Reporting a vulnerability

Report vulnerabilities privately with GitHub Security Advisories for this repository ("Report a vulnerability" on
the Security tab). Do not open a public issue. Include the version (commit), what you observed, and steps to reproduce.

## Threat model and trust boundaries

| Component                               | Trusted?                                       | Notes                                                                                                                                    |
| --------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Card (YubiKey)                          | For the private key and the touch requirement. | Its answers are still parsed as untrusted input (see below).                                                                             |
| USB link                                | No.                                            | Anything on the bus can read the APDUs, including the PIN unless the KDF is on.                                                          |
| `pcscd` and the pcsclite addon          | Partly.                                        | They run with your privileges or as root and see every APDU. A malicious `pcscd` can read the PIN and ask the card for other signatures. |
| Host (OS, Bun, this code, the terminal) | Yes.                                           | A compromised host can show you one transaction and sign another, and can read the PIN. Use a clean, dedicated machine.                  |
| Transaction JSON                        | No.                                            | Validated strictly. The hash is computed locally from its fields.                                                                        |

What the tool does about each:

- **Transaction JSON.** It accepts only Safe 1.3.0, 1.4.1 and 1.5.0, which share one EIP-712 domain. The JSON is given
  as a command-line argument and must be at most 1 MiB, with no unknown or repeated keys. Command-line arguments are
  visible to other local users (`ps`, `/proc`) and may land in shell history; the transaction is not secret, but use a
  dedicated machine. The tool computes the
  `safeTxHash` from the fields and never signs a hash it was given. An included `safeTxHash` must match. The tool
  decodes the calldata (ERC-20, Safe configuration changes, one level of MultiSend) and warns about DELEGATECALL,
  calls to the Safe itself, configuration changes, unlimited approvals, gas refunds and unknown calldata. Compare the
  `safeTxHash` it shows with the one in Safe{Wallet} before you type `sign`.
- **Card answers.** BER-TLV, chained responses (bounded in count and size), the public key (which must lie on
  secp256k1), the KDF-DO (which must be well-formed and within an iteration limit) and status words are all parsed
  defensively. Text from the card or from PC/SC is made printable before it is shown. The signature is normalised to
  low-s and must recover to the address the user chose, or the tool refuses to print it.
- **Card selection.** Discovery reads each YubiKey without changing it. The signing session is a single
  `SCARD_SHARE_EXCLUSIVE` connection. In that session the tool reads the serial and address again and refuses if
  they changed. Every connection ends with `SCARD_RESET_CARD`, which clears the PIN verification: RESET on success,
  on errors, and on SIGINT/SIGTERM/SIGHUP (the tool resets the card and then exits with 130, 143 or 129); on SIGKILL
  or a crash, pcscd's client cleanup applies. If stdin closes or fails during a prompt, the prompt fails with
  "Terminal input closed", so the session closes and resets the card.

  If two usable devices report the same serial or the same address, the tool refuses ("possible counterfeit
  device"). This check has limits: the serial and the public key are public values, so a counterfeit CCID device
  could replay the identity of your YubiKey, alone, and the tool would show it as that key. It still cannot sign for
  that key (the signature must recover to the chosen address), but it could capture the PIN and whatever you confirm.
  Only connect devices you trust.
- **Terminal.** The terminal stays in raw mode for the whole command. Keys typed before a prompt are discarded, so
  type-ahead never becomes an answer. The tool only signs after you type `sign`. A visible prompt echoes a typed character in
  clear only if the text so far, including that character, is a prefix of a valid answer: `1` to `N` for the key
  choice, `y`, `Y`, `n` or `N` for the single-key confirmation, a prefix of `sign` for the transaction confirmation,
  and a prefix of `yes` for the last-PIN-try confirmation. Every other character is echoed as `*`, and the answer is
  rejected. So a PIN typed at the `sign` or `yes` prompt shows only `*`.
- **Network.** None. The tool never opens a network connection.

## The PIN

The PIN is read from the raw terminal into a Buffer, without echo, and is never turned into a string. It never
appears in argv, the environment, output or error messages. The tool zeroes the PIN buffer, the KDF intermediates and
the encoded VERIFY APDU as soon as it has used them. This is best effort: the JavaScript runtime and the native PC/SC
layers may hold copies that the tool cannot reach.

**The VERIFY command sends the PIN to the card in plaintext over PC/SC and USB.** If the card has the OpenPGP KDF
enabled, the tool sends a salted, iterated hash of the PIN instead (iterated and salted S2K, with SHA-256 or SHA-512),
so a passive observer of the bus does not learn the PIN itself. The hash still unlocks the card if it is replayed,
and a short PIN can be brute-forced from it, so the KDF is no substitute for a trusted host. On firmware 5.2 and later
the card must report its KDF-DO, or the tool refuses to send the PIN.

To enable the KDF:

```sh
gpg --card-edit
gpg/card> admin
gpg/card> kdf-setup
```

Do this before you set the PINs: switching the KDF on can return the PINs to their defaults (`123456` and
`12345678`), so set or change them right after. The tool prints a recommendation when the KDF is off.

## Card policy

The tool refuses to sign with a card that does not meet this policy. `--i-accept-insecure-card` overrides the
refusal and prints a loud warning. Do not use it for real funds.

A blocked user PIN (no PIN tries left) is always refused, right after the card is read in the signing session and
before the transaction is shown; `--i-accept-insecure-card` does not override this. With one try left, the tool asks
you to type `yes` right before the PIN prompt.

| Requirement                            | Why                                                                                                                         | How to set it                                     |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Firmware 5.7 or later                  | Earlier firmware is vulnerable to EUCLEAK (YSA-2024-03, see below).                                                         | Firmware cannot be upgraded: use a newer YubiKey. |
| Signature touch policy `on` or `fixed` | Malware cannot sign silently. Each signature needs a physical touch. `fixed` cannot be turned off without deleting the key. | `ykman openpgp keys set-touch sig fixed`          |
| PIN valid for one signature            | A verified PIN cannot be reused for a second signature.                                                                     | `gpg --card-edit`, then `admin`, then `forcesig`. |

`forcesig` toggles the setting, so check the result: `gpg --card-status` must show `Signature PIN ....: forced`. The
tool reads the setting from the card's PW status bytes.

### M1: EUCLEAK and imported keys

EUCLEAK (Yubico advisory YSA-2024-03) is a side channel in the Infineon cryptographic library used by YubiKey 5
firmware before 5.7. An attacker who has the YubiKey in hand for a short time, with specialised equipment, can extract
an ECDSA private key from it. Firmware 5.7 and later fixes this. This is why the tool refuses older firmware.

The firmware is not the only question. You also need to know where the key came from. A key that was generated
elsewhere and then imported onto the card (for example with `keytocard` in GnuPG) is weaker than one generated on
the device:

- The key existed outside the card, in memory and usually on disk, on the machine that created it. Backups, swap,
  GnuPG's own private-key files and copies made during the import can survive.
- The card cannot prove that it is the only holder of the key. Anyone who ever had a copy can sign as that Safe owner
  without the YubiKey, without the PIN and without a touch, and the card policy cannot stop it.

The recommended rotation, if your Safe owner key was imported or ever lived on firmware older than 5.7:

**Generate the new key on a second YubiKey, never on the one that holds the current owner key.** `key-attr` and
`generate` overwrite the existing key(s) in the OpenPGP slots: run on the current device, they destroy the current
owner key before the Safe knows the new one. Keep the old key and its device until the owner swap is confirmed
on-chain. The old key is removed only in the last step.

1. Take a **second** YubiKey with firmware 5.7 or later. Check its serial before going on, so you do not work on the
   current owner's device by mistake.
2. On that second YubiKey, generate a new secp256k1 signature key on the device (in GnuPG,
   `gpg --expert --card-edit`, then `admin`, then `key-attr` to choose ECC and secp256k1 for the signature key, then
   `generate`, and decline the off-card backup). This overwrites whatever keys that YubiKey held.
3. Attest that the key was generated on the card. See Yubico's OpenPGP attestation documentation on
   developers.yubico.com. `ykman openpgp keys attest sig <file>` produces the
   attestation certificate for the signature key. It is signed by the device's attestation intermediate certificate
   (`ykman openpgp certificates export att <file>`), which chains to Yubico's root CA. Verify the whole chain, and
   check that the attested public key is the new key. Verify these ykman commands against your ykman version.
4. Apply the card settings above (touch `fixed`, PIN once, KDF) to the second YubiKey.
5. Get the new key's address (this tool shows it when it lists the YubiKeys).
6. Add that address as an owner of the Safe, in a transaction signed by the current owners (the old key still
   signs here).
7. Check on-chain that the new address is an owner (in Safe{Wallet} or on a block explorer), and that the new key
   can sign: for example, sign the next transaction with it.
8. Remove the old owner from the Safe in a separate transaction, and keep the threshold correct.
9. Check on-chain that the owner list and threshold are what you expect. Only then retire the old key: destroy every
   copy of it and reset the OpenPGP application of the old device.

### M3: one key for Safe only

Use a dedicated YubiKey, or at least a dedicated OpenPGP signature key, for Safe signing only. Never also use it for
GnuPG email, commit or file signatures. Other software that can make the card sign (`gpg`, `scdaemon`, `gpg-agent`, a
git hook) could send it a 32-byte value that is really a Safe `safeTxHash`, and a signature over it is a valid Safe
owner signature. Keeping the key for Safe only means that this tool, which shows you the transaction first, is the
only thing that asks it to sign. Stop scdaemon while signing (`gpgconf --kill scdaemon`): it would otherwise hold the
card, and the exclusive session would fail.

## The card is never written

Every command APDU goes through an allowlist before it is sent. Anything not on it is refused before it reaches
PC/SC. The class byte must be `00`.

| Command                                                  | Header (INS P1 P2)                             | Command data                                                         |
| -------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------- |
| SELECT the OpenPGP application                           | `A4 04 00`                                     | Exactly `D2 76 00 01 24 01`                                          |
| GET DATA: AID, PW status, signature touch policy, KDF-DO | `CA 00 4F`, `CA 00 C4`, `CA 00 D6`, `CA 00 F9` | —                                                                    |
| Yubico GET VERSION                                       | `F1 00 00`                                     | —                                                                    |
| READ PUBLIC KEY of the signature key                     | `47 81 00`                                     | Exactly `B6 00` (P1 `81` only reads the key, it never generates one) |
| VERIFY PW1 for signing                                   | `20 00 81`                                     | The PIN, or its KDF hash                                             |
| PSO: COMPUTE DIGITAL SIGNATURE                           | `2A 9E 9A`                                     | The 32-byte `safeTxHash`                                             |
| GET RESPONSE                                             | `C0 00 00`                                     | —                                                                    |

So the tool cannot generate or import keys, change PINs or settings, write any data object, or select another
application. The only commands that change card state are VERIFY PW1 (which sets the PIN verification state, cleared
by the reset at the end) and PSO:CDS (which increments the signature counter).

## Supply chain

- Every dependency is pinned to an exact version in `package.json`. `bunfig.toml` sets `exact = true`, so new ones are
  pinned too.
- `bunfig.toml` sets `frozenLockfile = true`: an install never changes `bun.lock`, and fails if it does not match.
  Install with `bun install --frozen-lockfile`.
- `bunfig.toml` sets `minimumReleaseAge = 604800`: Bun refuses package versions published less than 7 days ago,
  which leaves time for a hijacked release to be found and pulled.
- `bunfig.toml` sets `auto = "disable"` and the `sign` script runs `bun --no-install`: Bun never installs a missing
  package at run time, so only the locked dependencies can be loaded.
- The runtime dependencies are `@noble/curves`, `@noble/hashes`, `viem`, `zod` and `@pokusew/pcsclite`.
  `@pokusew/pcsclite` is a native addon. It is the only package listed in `trustedDependencies`, so it is the only one
  that runs an install script (to compile against the system pcsc-lite). Review changes to it with particular care:
  it runs native code with access to every APDU.
