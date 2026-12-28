import { faker } from '@faker-js/faker';
import { join, resolve } from 'node:path';
import { validateMnemonic } from '@scure/bip39';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import type { CardInfo } from '#src/core/card/card.types.ts';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { createMnemonic } from '#src/core/crypto/mnemonic.ts';
import { mnemonicText } from '#src/testing/mnemonic-words.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import { NEW_PIN_RULES } from '#src/core/card/card.constants.ts';
import { SECP256K1_N } from '#src/core/crypto/crypto.constants.ts';
import type { Version } from '#src/shared/version/version.types.ts';
import type { PinReference } from '#src/core/openpgp/openpgp.types.ts';
import type { BundledPackage } from '#src/packaging/packaging.types.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';
import { HOSTED_CHAIN_NAMES } from '#src/modules/safe/api/api.constants.ts';
import { type Hex, getAddress, type Address, encodeFunctionData } from 'viem';
import { CONFIG_KEY_RECORD_LENGTH } from '#src/core/config/config.constants.ts';
import type { SafeTxFixture, FakePackageJson } from '#src/testing/testing.types.ts';
import { MULTISEND_DEPLOYMENTS } from '#src/modules/safe/sign/safe/safe.constants.ts';
import type {
  Route,
  HelpEntry,
  LazyRoute,
  GroupRoute,
  RouteEntry,
  CommandRoute,
} from '#src/core/router/router.types.ts';
import {
  testAbi,
  PRINTABLE_ASCII,
  LOWER_CASE_HEX_LETTER,
  UPPER_CASE_HEX_LETTER,
} from '#src/testing/testing.constants.ts';

/**
 * Makes a route that is its own entry of the route tree, already loaded.
 *
 * @param {R} route - The route.
 * @param {readonly string[]} names - The words that reach it.
 *
 * @returns {R & LazyRoute<R>} The route with its names, which loads itself.
 */
function asEntry<R extends Route>(route: R, names: readonly string[]): R & LazyRoute<R> {
  const entry: R & LazyRoute<R> = { ...route, names, load: (): Promise<R> => Promise.resolve(entry) };
  return entry;
}

/**
 * A random checksummed address with both upper- and lower-case letters, so that changing the case of one letter
 * always breaks its checksum and its all-upper-case form is never the checksummed one.
 *
 * @returns {Address} A checksummed address with mixed-case letters.
 */
export function fakeAddress(): Address {
  const address = getAddress(faker.finance.ethereumAddress());
  return LOWER_CASE_HEX_LETTER.test(address) && UPPER_CASE_HEX_LETTER.test(address) ? address : fakeAddress();
}

/**
 * A random byte value.
 *
 * @returns {number} An integer from 0 to 255.
 */
export function fakeByte(): number {
  return faker.number.int({ min: 0, max: 0xff });
}

/**
 * Random bytes.
 *
 * @param {number} length - How many bytes.
 *
 * @returns {Buffer} A new buffer of that length.
 */
export function fakeBytes(length: number): Buffer {
  return Buffer.from(faker.helpers.multiple(fakeByte, { count: length }));
}

/**
 * A random 32-byte hash.
 *
 * @returns {Hex} 64 lower-case hex digits after `0x`.
 */
export function fakeHash(): Hex {
  return `0x${fakeBytes(32).toString('hex')}`;
}

/**
 * A random configuration key record, as private-use DO 0103 holds it.
 *
 * @returns {Buffer} 64 random bytes: the 32-byte key, then the 32-byte file digest.
 */
export function fakeConfigKeyRecord(): Buffer {
  return fakeBytes(CONFIG_KEY_RECORD_LENGTH);
}

/**
 * A random card serial, as the card info reports it.
 *
 * @returns {string} 8 upper-case hex digits.
 */
export function fakeSerial(): string {
  return fakeBytes(4).toString('hex').toUpperCase();
}

/**
 * A random numeric PIN (valid for the card, and never a prefix of a prompt answer).
 *
 * @returns {string} 6 to 8 decimal digits.
 */
export function fakePin(): string {
  return faker.string.numeric({ length: { min: 6, max: 8 }, allowLeadingZeros: true });
}

/**
 * Distinct YubiKey reader names.
 *
 * @param {number} count - How many names.
 *
 * @returns {string[]} The names, in sorted order.
 */
export function fakeReaderNames(count: number): string[] {
  return faker.helpers
    .uniqueArray(() => `Yubico YubiKey OTP+FIDO+CCID ${faker.string.numeric(2)} 00`, count)
    .toSorted((left, right) => left.localeCompare(right));
}

/**
 * One random YubiKey reader name.
 *
 * @returns {string} A name that matches the YubiKey reader pattern.
 */
export function fakeReaderName(): string {
  return fakeReaderNames(1)[0] ?? '';
}

/**
 * A random decimal string of a uint256 field.
 *
 * @param {bigint} [max] - The largest value (default 2^64).
 *
 * @returns {string} A decimal number from 1 to `max`.
 */
export function fakeUint(max: bigint = 2n ** 64n): string {
  return faker.number.bigInt({ min: 1n, max }).toString();
}

/**
 * A random version whose parts are all at least 1, so a lower version exists in each part.
 *
 * @returns {Version} Major, minor and patch from 1 to 9.
 */
export function fakeVersion(): Version {
  return {
    major: faker.number.int({ min: 1, max: 9 }),
    minor: faker.number.int({ min: 1, max: 9 }),
    patch: faker.number.int({ min: 1, max: 9 }),
  };
}

/**
 * A random wallet passphrase.
 *
 * @param {number} [length] - Characters (default random, 1 to 256).
 *
 * @returns {string} Printable ASCII characters (0x20-0x7E), spaces and punctuation included.
 */
export function fakePassphrase(length: number = faker.number.int({ min: 1, max: 256 })): string {
  return faker.string.fromCharacters(PRINTABLE_ASCII, length);
}

/**
 * A random valid secp256k1 private key: below 2^255 (so below the curve order) and never zero.
 *
 * @returns {Buffer} 32 bytes, big-endian.
 */
export function fakeScalar(): Buffer {
  const scalar = fakeBytes(32);
  scalar.writeUInt8(fakeByte() & 0x7f, 0);
  scalar.writeUInt8(fakeByte() | 0x01, 31);
  return scalar;
}

/**
 * A random uncompressed secp256k1 public key (a real curve point), from faker bytes so `FAKER_SEED` replays it.
 *
 * @returns {Buffer} 65 bytes, `04 ‖ x ‖ y`.
 */
export function fakePublicKey(): Buffer {
  return Buffer.from(secp256k1.getPublicKey(fakeScalar(), false));
}

/**
 * A 65-byte uncompressed point that is not on secp256k1, as a card answers for a key on another curve (an SSH key on
 * P-256, say).
 *
 * @returns {Buffer} `04`, then 64 random bytes.
 */
export function fakeForeignPoint(): Buffer {
  return Buffer.concat([Buffer.of(0x04), fakeBytes(64)]);
}

/**
 * A random compressed secp256k1 public key (a real curve point).
 *
 * @returns {Buffer} 33 bytes, `02` or `03` then x.
 */
export function fakeCompressedPublicKey(): Buffer {
  return Buffer.from(secp256k1.getPublicKey(fakeScalar(), true));
}

/**
 * A random Bitcoin network ykwallet supports.
 *
 * @returns {BitcoinNetwork} `mainnet` or `signet`.
 */
export function fakeBitcoinNetwork(): BitcoinNetwork {
  return faker.helpers.arrayElement(Object.values(BITCOIN_NETWORK));
}

/**
 * A random key creation time.
 *
 * @returns {number} Unix seconds, an unsigned 32-bit integer.
 */
export function fakeTimestamp(): number {
  return faker.number.int({ min: 1, max: 0xff_ff_ff_ff });
}

/**
 * A random new PIN, valid for the card and never its factory default.
 *
 * @param {PinReference} reference - Which PIN: user (6 to 127 characters) or admin (8 to 127).
 *
 * @returns {string} Printable ASCII characters.
 */
export function fakeNewPin(reference: PinReference): string {
  const { minLength, maxLength, defaultPin } = NEW_PIN_RULES[reference];
  const pin = fakePassphrase(faker.number.int({ min: minLength, max: maxLength }));
  return pin === defaultPin ? fakeNewPin(reference) : pin;
}

/**
 * A random 24-word mnemonic shape: lower-case words of 3 to 8 letters (not a valid BIP-39 phrase).
 *
 * @returns {string} 24 words separated by single spaces.
 */
export function fakeMnemonic(): string {
  return faker.helpers
    .multiple(() => faker.string.alpha({ casing: 'lower', length: { min: 3, max: 8 } }), { count: 24 })
    .join(' ');
}

/**
 * Random indices into the BIP-39 English wordlist, without a valid checksum: for showing words, not deriving keys.
 *
 * @param {number} [count] - How many words; 24 when left out.
 *
 * @returns {Uint16Array} The indices, each 0 to 2047.
 */
export function fakeWordIndices(count?: number): Uint16Array {
  return Uint16Array.from(
    faker.helpers.multiple(() => faker.number.int({ min: 0, max: 2047 }), { count: count ?? 24 }),
  );
}

/**
 * The address of a random published Safe MultiSend or MultiSendCallOnly deployment, checksummed.
 *
 * @param {boolean} [doesDefaultZeroToSelf] - Pick only among the deployments that do (`true`) or do not (`false`) send a
 *   zero inner target to the Safe; any deployment when left out.
 *
 * @returns {Address} The deployment's address.
 */
export function fakeMultiSendAddress(doesDefaultZeroToSelf?: boolean): Address {
  const candidates = [...MULTISEND_DEPLOYMENTS].filter(
    ([, deployment]) => doesDefaultZeroToSelf === undefined || deployment.defaultsZeroToSelf === doesDefaultZeroToSelf,
  );
  return getAddress(faker.helpers.arrayElement(candidates)[0]);
}

/**
 * A random POSIX locale name for a language: a region, and sometimes a codeset and a modifier.
 *
 * @param {string} language - The language part, e.g. `en`.
 *
 * @returns {string} E.g. `en_GB`, `en_US.UTF-8` or `en_IE.UTF-8@euro`.
 */
export function fakeLocaleName(language: string): string {
  const codeset = faker.helpers.maybe(() => `.${faker.helpers.arrayElement(['UTF-8', 'utf8', 'ISO-8859-1'])}`) ?? '';
  const modifier = faker.helpers.maybe(() => `@${faker.string.alpha({ casing: 'lower', length: 4 })}`) ?? '';
  return `${language}_${faker.location.countryCode()}${codeset}${modifier}`;
}

/**
 * A random two-letter language code the tool has no text for.
 *
 * @returns {string} Two lower-case letters that name none of `LOCALES`.
 */
export function fakeUnsupportedLanguage(): string {
  const language = faker.string.alpha({ casing: 'lower', length: 2 });
  const supported: readonly string[] = LOCALES;
  return supported.includes(language) ? fakeUnsupportedLanguage() : language;
}

/**
 * A random word of the BIP-39 English wordlist.
 *
 * @returns {string} The word, lower case, 3 to 8 letters.
 */
export function fakeSeedWord(): string {
  return faker.helpers.arrayElement(wordlist);
}

/**
 * A random valid 24-word English BIP-39 phrase, from random entropy.
 *
 * @returns {string} 24 words separated by single spaces.
 */
export function fakeSeedPhrase(): string {
  return mnemonicText(createMnemonic(fakeBytes));
}

/**
 * A random 24-word phrase of English BIP-39 words whose checksum is wrong: a valid phrase with its last word replaced.
 *
 * @returns {string} 24 words separated by single spaces.
 */
export function fakeInvalidSeedPhrase(): string {
  const words = fakeSeedPhrase().split(' ').slice(0, -1);
  const lastWords = wordlist.filter((word) => !validateMnemonic([...words, word].join(' '), wordlist));
  return [...words, faker.helpers.arrayElement(lastWords)].join(' ');
}

/**
 * A random `package.json` as the CLI reads it.
 *
 * @param {Version} minimumNode - The oldest supported Node.js, for `engines.node`.
 *
 * @returns {FakePackageJson} A semantic `version` and `engines.node` written `>=major.minor.patch`.
 */
export function fakePackageJson(minimumNode: Version): FakePackageJson {
  return { version: faker.system.semver(), engines: { node: `>=${formatVersion(minimumNode)}` } };
}

/**
 * Card facts for a card that is not set up: no KDF, touch not on, PIN valid for many signatures, and 2 or 3 tries left.
 *
 * @param {Partial<CardInfo>} [overrides] - Fields to replace.
 *
 * @returns {CardInfo} A card info.
 */
export function fakeCardInfo(overrides: Partial<CardInfo> = {}): CardInfo {
  return {
    serial: fakeSerial(),
    firmwareVersion: fakeVersion(),
    signatureTouchPolicy: faker.helpers.arrayElement(['off', 'cached', 'cached-fixed']),
    authenticationTouchPolicy: faker.helpers.arrayElement(['off', 'cached', 'cached-fixed']),
    kdf: { kind: 'none' },
    pinValidForMultipleSignatures: true,
    pinTriesLeft: faker.number.int({ min: 2, max: 3 }),
    adminPinTriesLeft: faker.number.int({ min: 2, max: 3 }),
    resettingCodeTriesLeft: 0,
    ...overrides,
  };
}

/**
 * KDF parameters of a card whose KDF is on.
 *
 * @returns {CardInfo['kdf']} Iterated-salted S2K with random salts.
 */
export function fakeKdfOn(): CardInfo['kdf'] {
  return {
    kind: 'iterated-salted-s2k',
    hashAlgorithm: 'sha256',
    iterationCount: faker.number.int({ min: 1, max: 0x7f_ff_ff }),
    pw1Salt: fakeBytes(8),
    pw3Salt: fakeBytes(8),
  };
}

/**
 * The shared values of a test file's Safe transactions. Draw it once per file, so the transactions a test builds and
 * the values it expects agree.
 *
 * @returns {SafeTxFixture} A random Safe, token, recipient and nonce, and an ERC-20 transfer between them.
 */
export function fakeSafeTxFixture(): SafeTxFixture {
  const recipient = fakeAddress();
  const transferAmount = faker.number.bigInt({ min: 1n, max: 10n ** 24n });
  return {
    safeAddress: fakeAddress(),
    tokenAddress: fakeAddress(),
    recipient,
    nonce: fakeUint(10_000n),
    transferAmount,
    transferData: encodeFunctionData({ abi: testAbi, functionName: 'transfer', args: [recipient, transferAmount] }),
  };
}

/**
 * A random base URL of a Safe service.
 *
 * @returns {string} An https URL with a path and no final `/`.
 */
export function fakeServiceUrl(): string {
  return `https://${faker.internet.domainName()}/${faker.lorem.slug(2)}`;
}

/**
 * A random API key.
 *
 * @returns {string} 40 to 200 letters and digits.
 */
export function fakeApiKey(): string {
  return faker.string.alphanumeric({ length: { min: 40, max: 200 } });
}

/**
 * A random chain id.
 *
 * @returns {number} An integer from 1 to 2^32.
 */
export function fakeChainId(): number {
  return faker.number.int({ min: 1, max: 2 ** 32 });
}

/**
 * A random chain id Safe hosts no Transaction Service for, so none is offered when one is asked for.
 *
 * @returns {number} An integer from 1 to 2^32, not in `HOSTED_CHAIN_NAMES`.
 */
export function fakeUnhostedChainId(): number {
  const chainId = fakeChainId();
  return HOSTED_CHAIN_NAMES.has(chainId) ? fakeUnhostedChainId() : chainId;
}

/**
 * A random owner signature as `ykwallet safe sign` prints it.
 *
 * @returns {Hex} `0x`, 64 random bytes, then `v` 27 or 28; lower-case.
 */
export function fakeOwnerSignature(): Hex {
  return `0x${fakeBytes(64).toString('hex')}${faker.helpers.arrayElement(['1b', '1c'])}`;
}

/**
 * A signature as a YubiKey makes it: with a random nonce, so each call gives other bytes for the same hash and key.
 *
 * @param {Hex} hash - The 32-byte hash to sign.
 * @param {Buffer} privateKey - The 32-byte private key.
 *
 * @returns {Hex} The 65-byte signature (r‖s‖v, v = 27/28), lower-case.
 */
export function fakeSignatureOver(hash: Hex, privateKey: Buffer): Hex {
  const digest = Buffer.from(hash.slice(2), 'hex');
  const signed = secp256k1.sign(digest, privateKey, {
    prehash: false,
    format: 'recovered',
    extraEntropy: fakeBytes(32),
  });
  const v = signed[0] === 0 ? '1b' : '1c';
  return `0x${Buffer.from(signed.subarray(1)).toString('hex')}${v}`;
}

/**
 * The other form of a signature: `s` → `n - s` with the other `v`, which recovers to the same address. A key never gives
 * it here, but anyone can compute it.
 *
 * @param {Hex} signature - A 65-byte signature (r‖s‖v, v = 27/28).
 *
 * @returns {Hex} The 65-byte high-s signature.
 */
export function otherForm(signature: Hex): Hex {
  const s = SECP256K1_N - BigInt(`0x${signature.slice(66, 130)}`);
  return `0x${signature.slice(2, 66)}${s.toString(16).padStart(64, '0')}${signature.endsWith('1b') ? '1c' : '1b'}`;
}

/**
 * A random lower-case word, long enough that two of them never collide within one test.
 *
 * @returns {string} Twelve lower-case letters.
 */
export function fakeWord(): string {
  return faker.string.alpha({ length: 12, casing: 'lower' });
}

/**
 * A random long flag.
 *
 * @returns {string} `--` followed by a random word.
 */
export function fakeFlag(): string {
  return `--${fakeWord()}`;
}

/**
 * A command route with a random name, summary and help, that accepts any arguments and resolves a random exit code. It
 * is also its own entry of the route tree.
 *
 * @param {Partial<CommandRoute & Pick<RouteEntry, 'names'>>} [overrides] - Fields to replace.
 *
 * @returns {CommandRoute & LazyRoute<CommandRoute>} The route.
 */
export function fakeCommandRoute(
  overrides: Partial<CommandRoute & Pick<RouteEntry, 'names'>> = {},
): CommandRoute & LazyRoute<CommandRoute> {
  const exitCode = faker.number.int({ min: 0, max: 255 });
  const { names = [fakeWord()], ...fields } = overrides;
  const route: CommandRoute = {
    kind: 'command',
    summary: faker.lorem.sentence(),
    help: faker.lorem.paragraph(),
    run: (): Promise<number> => Promise.resolve(exitCode),
    ...fields,
  };
  return asEntry(route, names);
}

/**
 * A help route as the app registers it, with random flags: no help text of its own, and its own entry of the route tree.
 *
 * @param {Partial<CommandRoute & Pick<HelpEntry, 'names'>>} [overrides] - Fields to replace.
 *
 * @returns {CommandRoute & HelpEntry} The route.
 */
export function fakeHelpRoute(
  overrides: Partial<CommandRoute & Pick<HelpEntry, 'names'>> = {},
): CommandRoute & HelpEntry {
  const { names = [`-${fakeWord().charAt(0)}`, fakeFlag()], ...fields } = overrides;
  const { kind, summary, run } = fakeCommandRoute(fields);
  return { ...asEntry<CommandRoute>({ kind, summary, run }, names), isHelp: true, aliases: [fakeFlag()] };
}

/**
 * A group route with a random name and summary, which is also its own entry of the route tree.
 *
 * @param {readonly RouteEntry[]} children - The routes it holds.
 * @param {readonly string[]} [names] - Its names; one random word when left out.
 *
 * @returns {GroupRoute & LazyRoute<GroupRoute>} The route.
 */
export function fakeGroupRoute(
  children: readonly RouteEntry[],
  names?: readonly string[],
): GroupRoute & LazyRoute<GroupRoute> {
  return asEntry<GroupRoute>({ kind: 'group', summary: faker.lorem.sentence(), children }, names ?? [fakeWord()]);
}

/**
 * A random folder that npm could keep global packages in, as an absolute path of this system.
 *
 * @returns {string} The path of a `node_modules` folder.
 */
export function fakeGlobalRoot(): string {
  return join(fakeAbsoluteFolder(), 'node_modules');
}

/**
 * A random folder, as an absolute path of this system.
 *
 * @returns {string} The path, different on every call.
 */
export function fakeAbsoluteFolder(): string {
  return resolve(faker.system.directoryPath(), faker.string.uuid());
}

/**
 * A random npm package name.
 *
 * @param {boolean} isScoped - Whether it has a scope, `@scope/name`.
 *
 * @returns {string} The name, lower-case.
 */
export function fakePackageName(isScoped: boolean): string {
  return isScoped ? `@${fakeWord()}/${fakeWord()}` : fakeWord();
}

/**
 * A random npm package whose code is in the bundle.
 *
 * @param {string} [name] - Its name (default random, without a scope).
 *
 * @returns {BundledPackage} The package, under the MIT license with a random text.
 */
export function fakeBundledPackage(name?: string): BundledPackage {
  return {
    name: name ?? fakePackageName(false),
    version: faker.system.semver(),
    license: 'MIT',
    licenseText: faker.lorem.paragraph(),
  };
}
