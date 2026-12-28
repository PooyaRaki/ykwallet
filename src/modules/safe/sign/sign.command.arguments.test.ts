import { expect, describe, test as it } from 'vitest';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { SIGN_PATH } from '#src/modules/safe/sign/sign.constants.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { parseCliArguments } from '#src/modules/safe/sign/sign.command.ts';
import { fakeFlag, fakeHash, fakeWord, fakeAddress, fakeChainId, fakeSafeTxFixture } from '#src/testing/faker.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const json = JSON.stringify(transactionJson(fixture));
const checksummed = fakeAddress();
/** The checksummed address with its first lower-case letter upper-cased, which breaks the checksum. */
const badChecksum = checksummed.replace(/[a-f]/u, (letter) => letter.toUpperCase());

describe('parseCliArguments, from the JSON', () => {
  it('reads the transaction JSON with no options', () => {
    expect(parseCliArguments([json])).toStrictEqual({
      source: { kind: 'json', json },
      signer: undefined,
      acceptOldFirmware: false,
    });
  });

  it('reads --signer (checksummed or lower case) and the old-firmware override', () => {
    expect(parseCliArguments([json, '--signer', checksummed, '--i-accept-old-firmware'])).toStrictEqual({
      source: { kind: 'json', json },
      signer: checksummed,
      acceptOldFirmware: true,
    });
    expect(parseCliArguments([`--signer=${checksummed.toLowerCase()}`, json]).signer).toBe(checksummed);
  });

  it('rejects a signer with a bad checksum or that is not an address', () => {
    expect(() => parseCliArguments([json, '--signer', badChecksum])).toThrow('Invalid --signer');
    expect(() => parseCliArguments([json, '--signer', '0x1234'])).toThrow('Invalid --signer');
  });

  it('rejects --chain-id, as the JSON carries its own chain', () => {
    const chainId = String(fakeChainId());
    expect(() => parseCliArguments([json, '--chain-id', chainId])).toThrow(
      SIGN_MESSAGES.chainIdWithJson(SIGN_MESSAGES.usage),
    );
  });
});

describe('parseCliArguments, no transaction', () => {
  it('asks how to give the transaction when none is given', () => {
    expect(parseCliArguments([]).source).toStrictEqual({ kind: 'ask' });
  });

  it('refuses --chain-id without a safeTxHash', () => {
    expect(() => parseCliArguments(['--chain-id', String(fakeChainId())])).toThrow(
      SIGN_MESSAGES.chainIdWithJson(SIGN_MESSAGES.usage),
    );
  });
});

describe('parseCliArguments, from the safeTxHash', () => {
  it('reads a safeTxHash and its chain as a transaction to fetch', () => {
    const safeTxHash = fakeHash();
    const chainId = fakeChainId();
    expect(parseCliArguments([safeTxHash, '--chain-id', String(chainId)]).source).toStrictEqual({
      kind: 'service',
      request: { safeTxHash, chainId },
    });
  });

  it('reads a safeTxHash alone, leaving its chain to the service', () => {
    const safeTxHash = fakeHash();
    expect(parseCliArguments([safeTxHash]).source).toStrictEqual({
      kind: 'service',
      request: { safeTxHash, chainId: undefined },
    });
  });

  it.each(['0', '-1', '1.5', 'mainnet'])('rejects the chain id %s', (chainId) => {
    expect(() => parseCliArguments([fakeHash(), `--chain-id=${chainId}`])).toThrow('Invalid --chain-id');
  });
});

describe('parseCliArguments, malformed arguments', () => {
  it.each([
    ['an empty argument', ['']],
    ['two arguments', [json, json]],
  ])('rejects %s, showing the usage', (_name, args) => {
    expect(() => parseCliArguments(args)).toThrow(SIGN_MESSAGES.usage);
  });

  it('refuses an unknown option, pointing to the help of safe sign', () => {
    const flag = fakeFlag();
    expect(() => parseCliArguments([json, flag])).toThrow(ROUTER_MESSAGES.unknownOption(flag, SIGN_PATH));
  });

  it('refuses a value for the old-firmware override', () => {
    expect(() => parseCliArguments([json, `--i-accept-old-firmware=${fakeWord()}`])).toThrow(
      ROUTER_MESSAGES.unexpectedValue('--i-accept-old-firmware', SIGN_PATH),
    );
  });

  it.each([
    ['at the end', [json, '--signer']],
    ['before another flag', [json, '--signer', '--i-accept-old-firmware']],
  ])('refuses --signer without a value %s, never signing with the default key', (_name, args) => {
    expect(() => parseCliArguments(args)).toThrow(ROUTER_MESSAGES.missingValue('--signer', SIGN_PATH));
  });

  it('refuses --signer given twice', () => {
    expect(() => parseCliArguments([json, '--signer', fakeAddress(), '--signer', fakeAddress()])).toThrow(
      ROUTER_MESSAGES.repeatedOption('--signer', SIGN_PATH),
    );
  });
});
