# Security

This tool signs Safe transactions with the OpenPGP signature key of a YubiKey (`ykwallet safe sign`), can put a seed-backed
key on a YubiKey (`ykwallet setup`), and can prove which addresses a YubiKey's keys have (`ykwallet address`). A signature it
produces can move everything the Safe holds, so this document says what the tool protects against, what it does not,
and how to set up the card.

## Reporting a vulnerability

Report vulnerabilities privately with GitHub Security Advisories for this repository ("Report a vulnerability" on
the Security tab). Do not open a public issue. Include the version (commit), what you observed, and steps to reproduce.

## Threat model and trust boundaries

| Component                                   | Trusted?                                       | Notes                                                                                                                                    |
| ------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Card (YubiKey)                              | For the private key and the touch requirement. | Its answers are still parsed as untrusted input (see below).                                                                             |
| USB link                                    | No.                                            | Anything on the bus can read the APDUs, including the PIN unless the KDF is on.                                                          |
| `pcscd` and the system PC/SC library        | Partly.                                        | They run with your privileges or as root and see every APDU. A malicious `pcscd` can read the PIN and ask the card for other signatures. |
| Host (OS, Node.js, this code, the terminal) | Yes.                                           | A compromised host can show you one transaction and sign another, and can read the PIN. Use a clean, dedicated machine.                  |
| Transaction JSON                            | No.                                            | Validated strictly. The hash is computed locally from its fields.                                                                        |

What the tool does about each:

- **Transaction JSON.** It accepts only Safe 1.3.0, 1.4.1 and 1.5.0, which share one EIP-712 domain. The JSON is given
  as a command-line argument and must be at most 1 MiB, with no unknown or repeated keys. Command-line arguments are
  visible to other local users (`ps`, `/proc`) and may land in shell history; the transaction is not secret, but use a
  dedicated machine. The tool computes the
  `safeTxHash` from the fields and never signs a hash it was given. An included `safeTxHash` must match. The tool
  decodes the calldata (ERC-20, Safe configuration changes, one level of MultiSend) and warns about calls to the Safe
  itself, configuration changes, unlimited approvals, gas refunds and unknown calldata. Calldata it cannot decode is
  shown as hex, and past 64 bytes only its first and last 32 bytes, so a huge payload cannot scroll the other fields
  off the screen. Compare the `safeTxHash` it shows, which covers every byte, with the one in Safe{Wallet} before you
  type `sign`.
- **DELEGATECALL.** A DELEGATECALL runs the target's code as the Safe, so the target decides what happens and decoded
  calldata proves nothing (a DELEGATECALL "ERC-20 transfer" can rewrite the owners). The tool refuses every
  DELEGATECALL except one to a published Safe MultiSend or MultiSendCallOnly deployment (1.3.0, 1.4.1 or 1.5.0, from
  safe-global/safe-deployments) whose calldata is a canonical `multiSend` batch, and it refuses any DELEGATECALL inside
  that batch. It refuses before anything is shown to sign, and there is no override. A `multiSend` sent by plain CALL is
  not run as the Safe, so it is shown as unknown calldata, not as a batch.
- **Card answers.** BER-TLV, chained responses (bounded in count and size), the public key (which must lie on
  secp256k1), the KDF-DO (which must be well-formed and within an iteration limit) and status words are all parsed
  defensively. Text from the card or from PC/SC is made printable before it is shown. The signature is normalised to
  low-s and must recover to the address the user chose, or the tool refuses to print it.
- **Card selection.** Discovery reads each YubiKey without changing it. A command then holds a single
  `SCARD_SHARE_EXCLUSIVE` connection to the one you choose. It reads the serial and address again when it connects, and
  refuses if they changed. `ykwallet safe sign` and `ykwallet btc send` reset the card before the review, which locks
  it, with the same check; a [reused signature](docs/sign.md#signing-the-same-transaction-again) uses no key, so there
  is no reset or review then. They check it once more after the review, before they ask for the PIN again. Every
  connection ends with `SCARD_RESET_CARD`, which clears the PIN verification: RESET on success, on errors, and on
  SIGINT/SIGTERM/SIGHUP (the tool resets the card and then exits with 130, 143 or 129); on SIGKILL or a crash, pcscd's
  client cleanup applies. If stdin closes or fails during a prompt, the prompt fails with "Terminal input closed", so
  the session closes and resets the card.

  If two usable devices report the same serial or the same address, the tool refuses ("possible counterfeit
  device"). Only `ykwallet config`, `ykwallet safe fetch` and `ykwallet safe push` accept two with the same
  address, such as two restored from one seed phrase: they don't use that key, and you pick the device by its serial.
  This check has limits: the serial and the public key are public values, so a counterfeit CCID device could replay the
  identity of your YubiKey, alone, and the tool would show it as that key. It still cannot sign for that key (the
  signature must recover to the chosen address), but it could capture the PIN and whatever you confirm. Only connect
  devices you trust.
- **Address proof.** Reading a card's address needs no PIN, so a device can report any address. `ykwallet address`
  prints the Ethereum and the Bitcoin address only after the card, unlocked with the user PIN, signs 32 random bytes
  from the host's CSPRNG with each key, one touch each, and the signature matches the key. Each address depends on its
  own proof only: the Ethereum one is printed first, and stays when the Bitcoin proof fails. The challenges are made on
  the host and the signatures are thrown away, so they cannot be used as a Safe owner signature or to spend bitcoin. A
  key that is missing, or a Bitcoin key that does not meet its policy, is never asked to sign: only the other address is
  printed, with the reason. The configuration only names the Bitcoin network; one that cannot be used is reported, and
  the mainnet address of the same key is printed. This proves the device holds the keys, not that it is a genuine
  YubiKey (attest that with `ykman`, as in step 3 of [M1](#m1-eucleak-and-imported-keys)). The [card
policy](#card-policy) applies as for `ykwallet safe sign`, without the old-firmware override, so the PIN never crosses
  USB in plaintext.
- **Terminal.** The terminal stays in raw mode for the whole command. Keys typed before a prompt are discarded, so
  type-ahead never becomes an answer. The tool only signs after you type `sign`. A visible prompt echoes a typed character in
  clear only if the text so far, including that character, is a prefix of a valid answer: `1` to `N` for the key
  choice, `y`, `Y`, `n` or `N` for the single-key confirmation, a prefix of `sign` for the transaction confirmation,
  and a prefix of `yes` for the last-PIN-try confirmation. Every other character is echoed as `*`, and the answer is
  rejected. So a PIN typed at the `sign` or `yes` prompt shows only `*`.
- **Network.** A command opens a network connection only when what you ask of it needs one. `ykwallet setup` and
  `ykwallet address` never do, nor does `ykwallet safe sign` with a transaction given as JSON or built in the terminal,
  unless you answer yes to pushing the signature or the configuration has a Queue Service. That service is then sent the
  `safeTxHash`, before you confirm, to look for a signature you already gave; one is reused only if it recovers to your
  address over the locally computed `safeTxHash`. `ykwallet` has no switch that blocks the network: to rule it out,
  disconnect the machine. Only the services in the configuration are contacted (by default, mempool.space for Bitcoin
  and no Safe service), and the public npm registry, by `ykwallet update` alone. No configured service is contacted
  before the card has accepted the user PIN. `ykwallet safe sign` pushes a signature only after you answered yes. The
  card stays connected, and unlocked for the configuration and the Bitcoin key, while a service answers and while you
  are asked whether to push; a signature still needs a touch, and a Safe signature the PIN again. A fetched transaction
  is validated as given JSON is and refused unless its fields hash to the `safeTxHash` you asked for, so a service
  cannot change a field unnoticed. Redirects are refused, so the API key goes only to the configured host. The API key
  comes from `YKWALLET_API_KEY`, or from the encrypted configuration, so it is never stored in plain text. See [network
services](docs/services.md).
- **The configuration file.** It is always encrypted, with a key kept on the YubiKey behind the user PIN next to the
  file's hash, so the service URLs and the Bitcoin settings cannot be read or changed without the card. Each
  card has its own file. Only the card's serial stays readable. A plain file is always refused, and no command writes the settings out decrypted. The
  language has its own plain file, which can only name a language `ykwallet` has. Deleting the configuration leaves
  `ykwallet` with its defaults and no Safe service. None of this protects against code running as you, which can read
  the PIN as you type it. See [the encrypted configuration](docs/services.md#the-encrypted-configuration).
- **Updates.** `ykwallet update` is the only command that starts another program: npm, run in your home directory. It
  installs only after you answer `y`, and exactly the version shown, never a tag, from the public registry, with
  install scripts off. ykwallet accepts only a plain `major.minor.patch` from the registry, never offers an older
  release, and warns about one less than 7 days old. It asks for no admin rights and does not use the YubiKey. An update trusts npm as the first install
  did: [verify the release](docs/verify.md) before you sign with it.

## The PIN

**Every command that uses a YubiKey starts with its user PIN.** You choose the key, the card checks the PIN, and only
then does the command start: before that, it only lists the connected YubiKeys, and it contacts no service. One guard in
front of the commands does this, not each command. There are two exceptions. `ykwallet setup` needs the admin PIN to
change anything, since a new card has only factory PINs. [`ykwallet config
unblock-pin`](#ykwallet-config-unblock-pin-sets-a-new-user-pin) starts with the admin PIN, since the user PIN is
blocked. The list shows each key's serial, firmware and whether it holds a key, never an address. That keeps `ykwallet`
from showing more, not the card: anyone holding a YubiKey can read its public keys, and so its addresses, with another
tool.

`ykwallet safe sign` and `ykwallet btc send` ask for the PIN twice, except when `ykwallet safe sign` prints a signature
the Queue Service already holds: nothing is signed then, and one PIN is enough. The card is locked while you review, and
the PIN is not kept in memory between the two, so walking away from a review leaves a locked card.

The PIN is read from the raw terminal into a Buffer, without echo, and is never turned into a string. A control key
typed into it (Tab, Esc, an arrow, a Ctrl key) stops the entry before anything is sent, so a stray key cannot turn the
right PIN into a wrong one that costs a try. It never appears in argv, the environment, output or error messages. The
tool zeroes the PIN buffer, the KDF intermediates and the encoded VERIFY APDU as soon as it has used them. This is best
effort: the JavaScript runtime and the native PC/SC layers may hold copies that the tool cannot reach.

**Without the OpenPGP KDF, the VERIFY command sends the PIN to the card in plaintext over PC/SC and USB.** So `ykwallet`
never asks for the user PIN of a card with the KDF off, not for signing and not for the configuration. Only
`ykwallet setup` works with such a card, and it sends the admin PIN in plaintext before it turns the KDF on. With the
KDF on, the tool sends a salted, iterated hash of the PIN (iterated and salted S2K, with SHA-256 or SHA-512), so a
passive observer of the bus does not learn the PIN itself. The hash still unlocks the card if it is replayed, and a
short PIN can be brute-forced from it, so the KDF is no substitute for a trusted host. On firmware 5.2 and later the
card must report its KDF-DO, or the tool refuses to send the PIN.

To enable the KDF:

```sh
gpg --card-edit
gpg/card> admin
gpg/card> kdf-setup
```

**The Bitcoin key stays unlocked for a session.** The authentication key signs with INTERNAL AUTHENTICATE, which the
card authorises with VERIFY PW1 in mode `82`. Unlike mode `81` for the signature key, that verification stays valid for
the whole card session: the "PIN valid for one signature" setting does not cover it. So the user PIN that a command
starts with unlocks this key too, for the `ykwallet safe` commands and `ykwallet config api-key` as well, since the
configuration needs the same mode. Only `ykwallet btc send` and `ykwallet address`, for its proof, ever ask it to sign.
`ykwallet btc send` therefore resets the card before the review, asks for the PIN again, and signs only what it showed
you, one touch per signature. A card reset ends every session and clears the verification. Within a session, the touch
policy, not the PIN, is what stops a second, silent signature.

Do this before you set the PINs: switching the KDF on can return the PINs to their defaults (`123456` and
`12345678`), so set or change them right after. Every command that needs the user PIN refuses a card without the KDF (see
[Card policy](#card-policy)), and `ykwallet setup` always turns it on.

## Card policy

`ykwallet safe sign` and `ykwallet address` apply this policy once, to every card, right after discovery: a card that does not
meet it is listed as unavailable with the reason and cannot be chosen, so neither command asks for its PIN.
Every setting below can be fixed on the card, so nothing overrides a refusal for one of them. Firmware cannot be
upgraded, so old firmware is the one exception: `ykwallet safe sign --i-accept-old-firmware` lets such a card sign after a
loud warning, as long as every setting is right (`ykwallet address` has no override). Do not use it for real funds.

These commands and the `ykwallet btc` ones refuse a blocked PIN at discovery, before a key is chosen; no flag overrides
this. `ykwallet config api-key`, `ykwallet safe fetch` and `ykwallet safe push` need only the user PIN, so they refuse a
blocked user PIN once the key is chosen, before asking for it. A blocked user PIN points to `ykwallet config
unblock-pin`, which sets a new one with the admin PIN and keeps the keys (see
[below](#ykwallet-config-unblock-pin-sets-a-new-user-pin)). Without PIN hashing it names the `gpg` steps instead. A
blocked admin PIN may mean someone tried to guess it, and the only way out is a wipe, so `ykwallet safe sign` points to
`ykwallet setup`, which offers it; this destroys the key. With one user PIN try left, the tool asks you to type `yes`
right before each PIN prompt.

A Resetting Code is not part of the policy. `ykwallet setup` never sets one that anyone knows, and replaces one already
on the card, but the signing commands do not look for one: the card says only that there is a code, not whether someone
knows it. Whoever knows the code and holds the card can set a new user PIN and sign with it: the touch stops
someone who controls only the computer, not someone with the card in hand.

If someone else may know the code on your card, replace it. The key stays: run `gpg --card-edit`, then `admin` and
`passwd`. Change the admin PIN first (option 3), then set a new user PIN with it (option 2), since whoever set the code
may know both. Then set a new long random Resetting Code (option 4) and do not keep it. `ykwallet setup` replaces the
code too, but it also replaces the key: do that only if you can restore the key from its seed phrase. A key made on the
card has no backup and would be gone for good.

| Requirement                            | Why                                                                                                                         | How to set it                                                                          |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Firmware 5.7 or later                  | Earlier firmware is vulnerable to EUCLEAK (YSA-2024-03, see below).                                                         | Firmware cannot be upgraded: use a newer YubiKey.                                      |
| Signature touch policy `on` or `fixed` | Malware cannot sign silently. Each signature needs a physical touch. `fixed` cannot be turned off without deleting the key. | `ykman openpgp keys set-touch sig fixed`                                               |
| PIN valid for one signature            | A verified PIN cannot be reused for a second signature.                                                                     | `gpg --card-edit`, then `admin`, then `forcesig`.                                      |
| PIN hashing (KDF) on                   | The PIN does not cross USB in plaintext (see [The PIN](#the-pin)).                                                          | `gpg --card-edit`, then `admin`, then `kdf-setup`, then set new PINs (it resets them). |

The `ykwallet btc` commands apply the same policy, plus three checks on the **authentication** slot, where the Bitcoin
key lives: it must hold a key (a card set up before Bitcoin support is refused, pointing to `ykwallet setup`), the key
must be secp256k1, and its touch policy must be `on` or `fixed` (`ykman openpgp keys set-touch aut fixed`), so every
Bitcoin signature needs a touch too. `ykwallet address` makes the same checks on that slot, and leaves the Bitcoin
address out when one fails. Each `btc` command applies the policy of its own slot only: a card whose Bitcoin side breaks
it can still sign Safe transactions, and the other way round.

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

**Prefer a key generated on the device, on a second YubiKey, never on the one that holds the current owner key.** `key-attr` and
`generate` overwrite the existing key(s) in the OpenPGP slots: run on the current device, they destroy the current
owner key before the Safe knows the new one. Keep the old key and its device until the owner swap is confirmed
on-chain. The old key is removed only in the last step.

1. Take a **second** YubiKey with firmware 5.7 or later. Check its serial before going on, so you do not work on the
   current owner's device by mistake.
2. On that second YubiKey, generate a new secp256k1 signature key on the device: run `ykwallet setup` and choose option `2`
   (on the YubiKey). Of the three OpenPGP keys it touches the signature key and the authentication key (the Bitcoin
   key), which it overwrites, and leaves the decryption key; it also sets the PINs and the card settings you choose. GnuPG does the same (`gpg --expert --card-edit`, then `admin`, then `key-attr`
   to choose ECC and secp256k1 for the signature key, then `generate`, and decline the off-card backup), but overwrites
   all three OpenPGP keys. Option `1` of `ykwallet setup` gives a seed-backed key you can restore instead. That is a
   trade-off, not a substitute: the key is made on the host and imported, so it is an imported key in the sense above,
   and you cannot attest it (see [Seed-backed keys](#seed-backed-keys)). Use it only if the ability to restore the owner
   key from paper matters more to you than on-device generation, and skip step 3 for it.
3. Attest that the key was generated on the card (`ykwallet setup` does not attest; do it with `ykman`). See Yubico's
   OpenPGP attestation documentation on developers.yubico.com. `ykman openpgp keys attest sig <file>` produces the
   attestation certificate for the signature key. It is signed by the device's attestation intermediate certificate
   (`ykman openpgp certificates export att <file>`), which chains to Yubico's root CA. Verify the whole chain, and
   check that the attested public key is the new key. Verify these ykman commands against your ykman version.
4. Apply the card settings above (touch `fixed`, PIN once, KDF) to the second YubiKey.
5. Get the new key's address with `ykwallet address`, which also has the card prove it holds the key.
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

The same holds for the authentication key, which is the Bitcoin key: do not also use it for SSH (`gpg-agent`'s SSH
support signs with that slot). A program that can make it sign could have it sign a 32-byte value that is really a
Bitcoin transaction digest. `ykwallet setup` replaces whatever key was in that slot, after naming it and asking for
`overwrite`.

## Signing never writes to the card

Every command APDU goes through an allowlist before it is sent. Anything not on it is refused before it reaches
PC/SC. The class byte must be `00`. Each step of a session has a fixed allowlist: `ykwallet safe sign` signs
with the list below, `ykwallet btc send` with the Bitcoin list after it, `ykwallet address` with each list for the proof
of its key, and none of them has a way to ask for the `ykwallet setup` list.

| Command                                                     | Header (INS P1 P2)                           | Command data                                                        |
| ----------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------- |
| SELECT the OpenPGP application                              | `A4 04 00`                                   | Exactly `D2 76 00 01 24 01`                                         |
| GET DATA: AID, PW status, touch policies, KDF-DO, app. data | `CA 00` + `4F`, `C4`, `D6`, `D8`, `F9`, `6E` | —                                                                   |
| Yubico GET VERSION                                          | `F1 00 00`                                   | —                                                                   |
| READ PUBLIC KEY of the signature or authentication key      | `47 81 00`                                   | Exactly `B6 00` or `A4 00` (P1 `81` only reads, it never generates) |
| VERIFY PW1 for signing                                      | `20 00 81`                                   | The PIN, or its KDF hash                                            |
| PSO: COMPUTE DIGITAL SIGNATURE                              | `2A 9E 9A`                                   | The 32-byte `safeTxHash`, or `address`'s 32-byte random challenge   |
| GET RESPONSE                                                | `C0 00 00`                                   | —                                                                   |

The Bitcoin list has the same read commands (every list reads `D8`, the authentication key's touch policy, during
discovery) and,
instead of the two signing commands above, VERIFY PW1 in mode `82` (`20 00 82`) and INTERNAL AUTHENTICATE
(`88 00 00`), whose data is the 32-byte digest of one input, or `address`'s second random challenge. Neither list holds
the other's signing commands, so a Bitcoin command cannot make an Ethereum signature, nor the other way round.

So signing cannot generate or import keys, change PINs or settings, write any data object, or select another
application. The only commands in those lists that change card state are VERIFY PW1 (which sets the PIN verification state, cleared
by each reset) and PSO:CDS (which increments the signature counter). GET DATA `6E` (application related
data) and READ PUBLIC KEY are read to find out whether the signature slot is empty: it is empty only when the
signature fingerprint is all zero and the card refuses to return the public key. `ykwallet safe sign` does not select an empty
card.

**Reading and saving the configuration has a list of its own, and a save writes to the card.** Every command except
`ykwallet setup` and `ykwallet config unblock-pin` may use it, `ykwallet address` only to read. A save happens when you
give the URL of a Safe service, for example. The list is the read commands, VERIFY PW1 in mode `82`, and GET DATA and
PUT DATA of the private data object `0103` (`CA 01 03` and `DA 01 03`), which holds the configuration's key and the
file's hash. Nothing on it can sign, and it writes nothing else: no key, PIN or card setting. See [the encrypted
configuration](docs/services.md#the-encrypted-configuration).

## `ykwallet config unblock-pin` sets a new user PIN

It works only on a card whose user PIN is blocked, whose admin PIN is not, and that has PIN hashing on, so neither PIN
crosses USB in plaintext. The list shows any other card as unavailable, with the reason. It uses no key, so it does not
matter what kind of key the card holds. It shows the admin PIN tries left and asks for `yes` before the last one. Its
list is the read commands, VERIFY PW3 (`20 00 83`) and RESET RETRY COUNTER with PW3 (`2C 02 81`), so it cannot sign,
wipe the card, or write a key, a card setting or the admin PIN.

## `ykwallet setup` writes to the card

`ykwallet setup` is a separate entry point with its own allowlist: the read commands above (including GET RESPONSE) plus
the writes below. It has no PSO:CDS, so it cannot sign; its VERIFY PW1 only ever carries random bytes, to block the
user PIN before a reset. Its GENERATE (`47 80 00`) accepts only the command data `B6 00` or `A4 00`, so it can
generate the signature and authentication keys and not the decryption key. A test asserts that the `ykwallet safe sign` list refuses every entry that exists only here,
GENERATE, TERMINATE DF and ACTIVATE FILE included: `ykwallet safe sign` can never wipe a card.

| Command                                            | Header (INS P1 P2)           | Purpose                                                                  |
| -------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------ |
| VERIFY PW3 (admin PIN)                             | `20 00 83`                   | Unlock the writes. The PIN, or its KDF hash.                             |
| PUT DATA: KDF-DO                                   | `DA 00 F9`                   | Turn on PIN hashing, with fresh random salts.                            |
| CHANGE REFERENCE DATA for PW3                      | `24 00 83`                   | Set the new admin PIN.                                                   |
| RESET RETRY COUNTER with PW3, setting PW1          | `2C 02 81`                   | Set the new user PIN without the old one.                                |
| PUT DATA: Resetting Code                           | `DA 00 D3`                   | Replace a code the card came with by a random one that is not kept.      |
| PUT DATA: signature, authentication key attributes | `DA 00 C1`, `DA 00 C3`       | ECDSA, secp256k1.                                                        |
| PUT DATA (odd INS): import the private key         | `DB 3F FF`                   | The key, in an extended header list. The plaintext key crosses USB here. |
| GENERATE ASYMMETRIC KEY PAIR                       | `47 80 00`                   | Generate a key on the card (option 2). Data exactly `B6 00` or `A4 00`.  |
| PUT DATA: fingerprints, generation times           | `DA 00 C7`, `C9`, `CE`, `D0` | So gpg and ykman see both slots as in use.                               |
| PUT DATA: signature, authentication touch          | `DA 00 D6`, `DA 00 D8`       | `02 20`: touch `fixed`.                                                  |
| PUT DATA: PW status bytes                          | `DA 00 C4`                   | PIN valid for one signature.                                             |
| VERIFY PW1 with random bytes                       | `20 00 81`                   | Block the user PIN, only right before a reset.                           |
| TERMINATE DF, ACTIVATE FILE                        | `E6 00 00`, `44 00 00`       | Reset the OpenPGP application, only once the admin PIN is blocked.       |

**The reset.** `ykwallet setup` checks the admin PIN with the card as soon as it is typed, so a wrong PIN is caught before
any seed is shown. The tries come from the card's own counter, which survives a restart. Before the last try a red box
warns that a wrong PIN wipes the card. When that try fails, or when the admin PIN is already blocked at the start and
the user answers `y` to `Wipe the card now? (y/N)`, setup resets the OpenPGP application the way `ykman openpgp reset`
does: it blocks the user PIN with random PINs, then sends TERMINATE DF and ACTIVATE FILE, with signals held back, and
checks that the card reads back blank with 3 tries on each PIN. It reads the admin PIN counter as 0 before it sends
anything, and refuses otherwise, so it never wipes a card whose admin PIN still works. If the card reads 0 tries after a
wrong PIN that was not the warned final try (an odd or hostile card), setup does not wipe at once: it shows the
blocked warning and asks `(y/N)`, as for a card blocked at the start. The reset deletes every OpenPGP
key on the card, not just the signature key; FIDO, PIV and the other YubiKey applications are not touched. A thief
gains nothing from it: the key is destroyed, not revealed. Setup then stops, and the user runs it again on the blank
card.

A key import or generation replaces whatever key the slot held, so `ykwallet setup` asks you to type `overwrite` first when
the slot is not empty, and it writes nothing until you have confirmed the seed backup (option 1), typed a seed phrase
with a valid checksum and its passphrase (option 3), or confirmed that the key has no backup (option 2). From the key
attributes until both keys and their touch policy are written, SIGINT, SIGTERM and SIGHUP are deferred, not ignored,
and handled right after, so a Ctrl+C cannot leave a key without its touch policy. A signal held back this way exits
before the fingerprints are written and the addresses are printed; `ykwallet safe sign` lists the card with the new
key's address.

The two keys and their touch policy are written as one step. If any part of it fails, setup shows why and tries the
whole step again by itself, up to 3 attempts. When the last one fails, it exits with `1`, prints no address, and says
what may be on the card:

- **No import went through:** no key was written. With option 1 the seed you wrote down is on no card, so destroy it;
  with option 3 the paper is still the backup of the key.
- **The Ethereum key was imported, the Bitcoin key was not:** the Ethereum key may be on the card. Keep the paper and run
  setup again with option 3.
- **A generation failed** (option 2): the card may hold no key or a new one, since an answer can be lost (for example,
  when the card is unplugged). Do not use it until setup is run again.
- **Both keys were written, the touch policy was not:** the keys may be on the card. Do not use it: keep the seed phrase,
  if you have one, and run setup again.

After the write, setup reads both public keys back and requires them to be the keys it put there (the derived ones, or
the ones the card returned from GENERATE). If either differs, it exits with `1`, prints no address, and tells you not to
use the card (and, with option 1, to destroy the backup you wrote; with option 3, to keep it).

## Seed-backed keys

This section is about options 1 and 3 of `ykwallet setup`: option 1 makes a new seed, option 3 restores a key from a seed
made earlier. With option 2 the key is generated on the card: there is no seed, no
passphrase and no backup, and none of the in-memory points below apply, since the private key never leaves the card.
The partial-failure and KDF points apply to every option.

The key `ykwallet setup` options 1 and 3 write is derived on the host from a BIP-39 seed (256-bit entropy, 24 English
words, and a required passphrase) at the path `m/44'/60'/0'/0/0`, so a standard wallet, or option 3 on another card,
restores the same address. **It is an imported key in the M1 sense above.** It existed outside the card, in the memory of the machine that ran setup, and
the card cannot prove it is the only holder. You cannot produce an on-device attestation for it. What you get in
exchange is a backup: if the YubiKey is lost, the owner key can be restored.

- **Anyone with the seed can sign without the YubiKey.** Anyone who gets the 24 words and the passphrase can
  sign as that Safe owner without the card, the PIN or a touch. The card policy cannot stop it. Treat the paper like
  the key itself: keep it offline and apart from the YubiKey, never type it into a computer (except into `ykwallet setup`
  option 3, to restore the key onto a card) or photograph it, and keep the passphrase apart from the paper. The passphrase is never stored, not even on the card, so forgetting
  it makes the backup worthless. It must be printable ASCII (1 to 256 bytes) so every wallet derives the same key.
- **The seed in memory.** The mnemonic never exists as a JavaScript string: it is a `Uint16Array` of word indices,
  and the passphrase stays a Buffer. Every secret step works on buffers the tool zeroes after use: the BIP-39 password
  (the words written as bytes), the PBKDF2 salt, the seed, each BIP-32 key and chain code (the key arithmetic is done
  on bytes, not bigints), and the private key. PBKDF2, HMAC-SHA512 and the secp256k1 point multiplication run in
  Node's OpenSSL, which keeps its copies in native memory and clears them when it frees them. The words reach the
  screen from one byte buffer, written once and zeroed when you type `done` (or cancel), and the word indices are
  zeroed then too.
- **The key in memory.** Right after derivation, the 32-byte private key is sealed with XChaCha20-Poly1305
  (`@noble/ciphers`) under a random 256-bit key, and the plaintext is zeroed. It is opened only into the key-import
  APDU buffer, and the opened key, that buffer, the wrapping key, the nonce and the ciphertext are zeroed right after
  the import. PIN and passphrase buffers are zeroed after use. This is best effort, and it has limits:
  - The wrapping key sits in the same process as the ciphertext. The sealing keeps the key from lying around readable
    (swap, crash dumps); it does not stop malware that can read the process.
  - Zeroing is the strongest wipe a JavaScript process has, but it is not a guarantee. OpenSSL clears its copies
    when it frees them, which happens at garbage collection, not at once. The sealing uses `@noble/ciphers` on
    buffers. The kernel may have swapped a page to disk before it was zeroed: disable swap (or encrypt it) and core
    dumps (`ulimit -c 0`) on the setup machine.
  - The import APDU carries the plaintext key over USB, because YubiKey OpenPGP has no secure messaging. `pcscd`, a
    USB sniffer or anything on the bus could read it.
  - With option 3 the words are typed on this machine. Each word is read into a fixed buffer, matched to its
    index in the wordlist byte by byte, and the buffer is zeroed at once; the words never become a string, and no
    error names a word. The screen shows one `*` per letter, so anyone who sees it learns the length of each word, not
    its letters; PINs and the passphrase show nothing. A keylogger, or anything that reads keystrokes, still
    sees them: type the words only into `ykwallet setup`, on a clean, offline machine, and never into anything else.
  - The seed screen is cleared (`ESC[2J ESC[3J ESC[H`) after you type `done`, but a terminal, multiplexer or screen
    recorder may keep what it displayed: tmux and screen keep their own scrollback, which this does not clear.
  - `ykwallet setup` refuses to start when stderr is not a terminal (redirected to a file or pipe), because the seed would
    be written there. Redirecting stdout, which gets only the address, is fine.
- **Run `ykwallet setup` on a clean, offline machine**, ideally a dedicated one booted from trusted media, with nothing
  else running. A compromised host can read the seed as it is shown.
- **Admin PIN after the KDF write (unconfirmed).** When setup turns on the KDF, it assumes writing the KDF-DO resets
  both PINs to their factory values, so right after the write it verifies the default admin PIN (`12345678`), hashed
  with the new KDF, and uses it to set the new PINs. This follows the earlier note on the KDF and has **not been
  confirmed on hardware**. If the card behaves differently, that check fails, and setup stops before the key is touched.
  When a step fails after the KDF write and before a new PIN is set, setup says the PINs are now the factory defaults
  (user `123456`, admin `12345678`, public protocol defaults); after that, it names which PIN is new. Do not use
  `ykwallet setup` for a real key until item 1 of the [hardware checklist](docs/setup-hardware-checklist.md) has passed.
- **Partial failures.** Setup turns on the KDF and makes the PIN valid for one signature before it writes a key, and sets
  touch `fixed` together with the keys. So a failed step never leaves a card that setup calls ready with one of them off.
  At the end it reads every security setting back. If one is off, it prints no address, one `Error:` line names the
  setting, and the exit code is `1`: do not use the card, keep the seed phrase, if you have one, and run setup again.
  Only the fingerprints and generation times are written after that step. If one fails, the later ones are not attempted;
  the addresses are still printed, one `Error:` line names the step, and the exit code is `1`. A failed fingerprint does
  not stop `ykwallet`, which reads the public key itself, but the slot then shows in `gpg` and `ykman` as empty (all-zero
  fingerprint) or, if setup replaced a key, with the old fingerprint. Running setup again makes new keys and addresses
  with options 1 and 2, and puts the same ones back with option 3. A failed generation time is cosmetic.

## Supply chain

- Every dependency is pinned to an exact version in `package.json`. `.yarnrc.yml` sets
  `defaultSemverRangePrefix: ""`, so new ones are pinned too.
- `.yarnrc.yml` sets `enableImmutableInstalls: true`: an install never changes `yarn.lock`, and fails if it does not
  match. Install with `yarn install --immutable`.
- `.yarnrc.yml` sets `npmMinimalAgeGate: 10080` (minutes): Yarn refuses package versions published less than 7 days
  ago, which leaves time for a hijacked release to be found and pulled.
- `.yarnrc.yml` sets `enableScripts: false`: no dependency runs an install script unless `package.json` allows it in
  `dependenciesMeta`.
- `.yarnrc.yml` pins `npmRegistryServer` to `https://registry.npmjs.org`, keeps `enableStrictSsl: true` and an empty
  `unsafeHttpWhitelist`: packages come only from the public registry, over verified HTTPS.
- `.yarnrc.yml` sets `approvedGitRepositories: []`: git dependencies are refused, so nothing bypasses the registry and
  its age gate.
- `.yarnrc.yml` sets `checksumBehavior: throw` and `enableHardenedMode: true`: an archive that does not match its
  `yarn.lock` checksum fails the install, and every lockfile entry is checked against the registry, so a tampered
  `yarn.lock` cannot point at a different package.
- `.yarnrc.yml` sets `enableStrictSettings: true`: a misspelled setting aborts Yarn instead of being silently ignored.
- `.yarnrc.yml` sets `injectEnvironmentFiles: []`: Yarn reads no `.env.yarn`, so a file dropped in the repository
  cannot change the environment of an install or a script.
- `packageManager` in `package.json` names Yarn with its SHA-512: Corepack refuses a Yarn download that differs.
- [yarn.config.cjs](yarn.config.cjs) holds the Yarn constraints, which `yarn constraints` and every install check
  (`enableConstraintsChecks: true`): every dependency and resolution is an exact version (no range, tag, git, file or
  URL), `packageManager` carries its hash, `engines.node` matches `.node-version`, and the install refuses an older
  Node.js.
- Dependabot waits before proposing a release: 7 days for patches, 14 for minors, 30 for majors, for both npm packages
  and GitHub Actions. Security updates are not delayed. Every action is pinned to a commit SHA, including the
  composite actions in `.github/actions/`.
- CI and release jobs run with no permissions by default and get only what each job needs, keep no Git credentials
  after checkout, stop after 5 minutes, and refuse network access to any host their job does not list
  (Harden-Runner, `egress-policy: block`). Only a push to `main` writes the Yarn package cache, by the exact lockfile,
  and a release uses none. zizmor and actionlint check the workflows on every run; a pull request that adds a
  dependency with a known vulnerability, or a license outside the allowed ones, fails dependency review.
- Installed from npm, `ykwallet` runs the bundle in `dist/`, which the [release workflow](.github/workflows/release.yml)
  builds from a tag on `main`, attests (a signed build provenance for the tarball and the files of `dist/` it lists) and
  publishes with npm provenance, only after a maintainer approves the publish job and the job has checked the attestation;
  [docs/verify.md](docs/verify.md) shows four ways to check it. The bundle is not minified and ships its source map.
- The bundle holds the code of the runtime dependencies and of everything they need, at the versions `yarn.lock` pins,
  in `dist/npm-*.js` files apart from this project's code. The published package has no `dependencies`, so npm fetches
  nothing else, and the attestation covers all the code that runs. The cost: a fix in a dependency reaches you only in a
  new release of `ykwallet`, and `npm audit` does not see the bundled packages. `dist/sbom.cdx.json` lists them for
  scanners that read CycloneDX files, and a [daily job](.github/workflows/audit.yml) audits the locked versions on
  `main` and the bundled ones of the latest release tag. GitHub pauses that job after 60 days without a
  commit. Run `ykwallet update` to stay on the newest release.
- From a clone, `yarn sign`, `yarn setup` and `yarn address` run `node` on the sources from `src/main.ts`, with the
  locked dependencies in `node_modules`. Node never installs anything at run time.
- The runtime dependencies are `@noble/ciphers`, `@noble/curves`, `@noble/hashes`, `@scure/bip39`,
  `@scure/btc-signer`, `viem` and `zod`, all plain JavaScript. None runs an install script (`enableScripts: false`, no exception).
- The card is reached through the operating system's own PC/SC library (`libpcsclite`, `PCSC.framework` or
  `winscard.dll`), loaded with Node's `node:ffi` in a worker thread (`src/core/pcsc/`). Review changes there with
  particular care: they handle every APDU, the PIN included, and a wrong struct layout corrupts memory.
