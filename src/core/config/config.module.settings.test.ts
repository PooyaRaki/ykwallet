import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeConfigSettings } from '#src/testing/config-run.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { fakeConfig, fakeConfigModule } from '#src/testing/fake-config.ts';
import type { AppConfig, ConfigChange } from '#src/core/config/config.types.ts';
import { fakeApiKey, fakeChainId, fakeServiceUrl } from '#src/testing/faker.ts';
import { DEFAULT_ESPLORA, DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';

/** How the configuration refuses a key of `txServices` that is no chain id. */
const INVALID_CHAIN_KEY = /^Invalid configuration: .*txServices/su;

/** How the configuration refuses an unknown key inside `bitcoin`. */
const INVALID_BITCOIN_KEY = /^Invalid configuration: .*bitcoin/su;

/** How the configuration refuses an unknown key inside `bitcoin.esplora`. */
const INVALID_ESPLORA_KEY = /^Invalid configuration: .*esplora/su;

/**
 * Loads the configuration as a run would.
 *
 * @param {FakeConfig} files - The encrypted file and the card that holds its key.
 *
 * @returns {Promise<AppConfig>} The configuration.
 */
function loadConfig(files: FakeConfig): Promise<AppConfig> {
  return fakeConfigModule(files).load();
}

/**
 * Changes the configuration as a run would.
 *
 * @param {FakeConfig} files - The encrypted file and the card that holds its key.
 * @param {ConfigChange} change - The change.
 *
 * @returns {Promise<AppConfig>} The configuration after the change.
 */
function updateConfig(files: FakeConfig, change: ConfigChange): Promise<AppConfig> {
  return fakeConfigModule(files).update(change);
}

describe('loadConfig', () => {
  it('reads the services, drops the final slashes of the URLs, and takes the API key from the environment', async () => {
    const chainId = String(fakeChainId());
    const txService = fakeServiceUrl();
    const queueService = fakeServiceUrl();
    const apiKey = fakeApiKey();
    const config = { txServices: { [chainId]: `${txService}/` }, queueService: `${queueService}//` };
    const files = fakeConfig({ config, environment: { YKWALLET_API_KEY: apiKey } });
    expect(await loadConfig(files)).toStrictEqual({
      mode: 'offline',
      txServices: { [chainId]: txService },
      queueService,
      bitcoin: { network: 'mainnet', esplora: DEFAULT_ESPLORA },
      apiKey,
      path: files.configPath,
    });
  });

  it('accepts an empty configuration, offline and without an API key', async () => {
    const files = fakeConfig({ config: {} });
    expect(await loadConfig(files)).toStrictEqual({
      ...DEFAULT_SETTINGS,
      apiKey: undefined,
      path: files.configPath,
    });
  });

  it.each(['offline', 'online'])('reads the mode %s', async (mode) => {
    const files = fakeConfig({ config: { mode } });
    expect((await loadConfig(files)).mode).toBe(mode);
  });

  it.each(['Online', '', true])('refuses the mode %j', async (mode) => {
    const files = fakeConfig({ config: { mode } });
    await expect(loadConfig(files)).rejects.toThrow(CONFIG_MESSAGES.modeFormat);
  });

  it.each(['localhost', '127.0.0.1', '[::1]'])('accepts plain http to %s', async (host) => {
    const queueService = `http://${host}:${faker.internet.port()}`;
    const files = fakeConfig({ config: { queueService } });
    expect((await loadConfig(files)).queueService).toBe(queueService);
  });

  it.each([
    ['plain http to another machine', `http://${faker.internet.domainName()}`],
    ['another scheme', `ftp://${faker.internet.domainName()}`],
    ['text that is no URL', faker.lorem.word()],
  ])('refuses %s', async (_name, queueService) => {
    const files = fakeConfig({ config: { queueService } });
    await expect(loadConfig(files)).rejects.toThrow(CONFIG_MESSAGES.serviceUrl);
  });

  it.each(['0', '01', '-1', '1.5', 'eth'])('refuses the chain id %s as a key of txServices', async (chainId) => {
    const files = fakeConfig({ config: { txServices: { [chainId]: fakeServiceUrl() } } });
    await expect(loadConfig(files)).rejects.toThrow(INVALID_CHAIN_KEY);
  });
});

describe('loadConfig refusals', () => {
  it('refuses an unknown key, so a typo is not silently ignored', async () => {
    const files = fakeConfig({ config: { [faker.string.alpha(12)]: fakeServiceUrl() } });
    await expect(loadConfig(files)).rejects.toThrow('Invalid configuration');
  });

  it('refuses a file that is not JSON, naming it', async () => {
    const files = fakeConfig({ text: `{${faker.lorem.word()}` });
    await expect(loadConfig(files)).rejects.toThrow(CONFIG_MESSAGES.configNotJson(files.configPath));
  });

  it('refuses a plain file even when it is valid, to load and to change, and leaves it as it is', async () => {
    const text = JSON.stringify(fakeConfigSettings());
    const files = fakeConfig({ text });
    const refusal = CONFIG_MESSAGES.configPlain(files.configPath);
    await expect(loadConfig(files)).rejects.toThrow(refusal);
    await expect(updateConfig(files, (settings) => settings)).rejects.toThrow(refusal);
    await expect(fakeConfigModule(files).setApiKey(fakeApiKey())).rejects.toThrow(refusal);
    expect([files.text(), files.store.opens]).toStrictEqual([text, 0]);
  });

  it('refuses a plain file put in the place of the encrypted one while the PIN is typed', async () => {
    const files = fakeConfig({ config: {} });
    const config = fakeConfigModule(files);
    files.store.beforeWork = (): void => files.setText(files.configPath, JSON.stringify(fakeConfigSettings()));
    await expect(config.load()).rejects.toThrow(CONFIG_MESSAGES.configPlain(files.configPath));
  });
});

describe('loadConfig file', () => {
  it('is offline without services when there is no file', async () => {
    const files = fakeConfig();
    expect(await loadConfig(files)).toStrictEqual({
      mode: 'offline',
      txServices: {},
      queueService: undefined,
      bitcoin: { network: 'mainnet', esplora: DEFAULT_ESPLORA },
      apiKey: undefined,
      path: files.configPath,
    });
  });

  it('looks in $XDG_CONFIG_HOME when it is an absolute path', async () => {
    const configHome = faker.system.directoryPath();
    const files = fakeConfig({ config: {}, environment: { XDG_CONFIG_HOME: configHome } });
    expect((await loadConfig(files)).path).toBe(join(configHome, 'ykwallet', 'config.json'));
  });

  it.each(['', faker.system.directoryPath().slice(1)])(
    'looks in ~/.config when $XDG_CONFIG_HOME is %j',
    async (home) => {
      const files = fakeConfig({ config: {}, environment: { XDG_CONFIG_HOME: home } });
      expect((await loadConfig(files)).path).toBe(files.configPath);
    },
  );

  it('passes on any other error reading the file', async () => {
    const message = faker.lorem.sentence();
    const files = fakeConfig({ config: {} });
    const broken = { ...files.sources.files, readText: (): Promise<string> => Promise.reject(new Error(message)) };
    const sources = { ...files.sources, files: broken };
    await expect(loadConfig({ ...files, sources })).rejects.toThrow(message);
  });
});

describe('loadConfig API key', () => {
  it('ignores an empty YKWALLET_API_KEY', async () => {
    const files = fakeConfig({ config: {}, environment: { YKWALLET_API_KEY: '' } });
    expect((await loadConfig(files)).apiKey).toBeUndefined();
  });

  it.each([
    ['a space', `${fakeApiKey()} ${fakeApiKey()}`],
    ['a newline', `${fakeApiKey()}\n`],
    ['a non-ASCII character', `${fakeApiKey()}é`],
  ])('refuses a YKWALLET_API_KEY with %s, without showing it', async (_name, apiKey) => {
    const files = fakeConfig({ config: {}, environment: { YKWALLET_API_KEY: apiKey } });
    const failure = loadConfig(files);
    await expect(failure).rejects.toThrow(`Invalid environment: ✖ ${CONFIG_MESSAGES.apiKeyFormat}`);
    await expect(failure).rejects.not.toThrow(apiKey);
  });
});

describe('updateConfig', () => {
  it('encrypts the change over the defaults when there is no file, on a card the person picks', async () => {
    const files = fakeConfig();
    const queueService = fakeServiceUrl();
    const config = await updateConfig(files, (settings) => ({ ...settings, mode: 'online', queueService }));
    const bitcoin = { network: 'mainnet', esplora: DEFAULT_ESPLORA };
    expect(config).toStrictEqual({
      mode: 'online',
      txServices: {},
      queueService,
      bitcoin,
      apiKey: undefined,
      path: files.configPath,
    });
    expect(await loadConfig(files)).toStrictEqual(config);
    expect(files.settings()).toStrictEqual({ mode: 'online', txServices: {}, queueService, bitcoin });
  });

  it('keeps what the change leaves alone', async () => {
    const chainId = String(fakeChainId());
    const txService = fakeServiceUrl();
    const files = fakeConfig({ config: { mode: 'online', txServices: { [chainId]: txService } } });
    const config = await updateConfig(files, (settings) => ({ ...settings, mode: 'offline' }));
    expect(config.txServices).toStrictEqual({ [chainId]: txService });
    expect(await loadConfig(files)).toStrictEqual(config);
  });

  it('writes nothing when the change is invalid', async () => {
    const original = { mode: 'online' };
    const files = fakeConfig({ config: original });
    const queueService = `ftp://${faker.internet.domainName()}`;
    await expect(updateConfig(files, (settings) => ({ ...settings, queueService }))).rejects.toThrow(
      CONFIG_MESSAGES.serviceUrl,
    );
    expect(files.settings()).toStrictEqual(original);
  });

  it('refuses to change a file that is already invalid', async () => {
    const files = fakeConfig({ config: { mode: faker.lorem.word() } });
    await expect(updateConfig(files, (settings) => settings)).rejects.toThrow(CONFIG_MESSAGES.modeFormat);
  });
});

describe('loadConfig bitcoin', () => {
  it('defaults bitcoin to mainnet and mempool.space', async () => {
    const files = fakeConfig({ config: {} });
    expect((await loadConfig(files)).bitcoin).toStrictEqual({
      network: 'mainnet',
      esplora: { mainnet: 'https://mempool.space/api', signet: 'https://mempool.space/signet/api' },
    });
  });

  it('fills the esplora defaults when only the network is given', async () => {
    const files = fakeConfig({ config: { bitcoin: { network: 'signet' } } });
    expect((await loadConfig(files)).bitcoin).toStrictEqual({ network: 'signet', esplora: DEFAULT_ESPLORA });
  });

  it('reads a signet network and a custom esplora URL', async () => {
    const signet = fakeServiceUrl();
    const files = fakeConfig({ config: { bitcoin: { network: 'signet', esplora: { signet: `${signet}/` } } } });
    expect((await loadConfig(files)).bitcoin).toStrictEqual({
      network: 'signet',
      esplora: { mainnet: DEFAULT_ESPLORA.mainnet, signet },
    });
  });

  it.each(['testnet', 'Mainnet', ''])('refuses the bitcoin network %j', async (network) => {
    const files = fakeConfig({ config: { bitcoin: { network } } });
    await expect(loadConfig(files)).rejects.toThrow(CONFIG_MESSAGES.bitcoinNetworkFormat);
  });

  it('refuses an unknown key inside bitcoin', async () => {
    const files = fakeConfig({ config: { bitcoin: { [faker.lorem.word()]: faker.lorem.word() } } });
    await expect(loadConfig(files)).rejects.toThrow(INVALID_BITCOIN_KEY);
  });

  it('refuses an unknown network inside esplora', async () => {
    const files = fakeConfig({ config: { bitcoin: { esplora: { testnet: fakeServiceUrl() } } } });
    await expect(loadConfig(files)).rejects.toThrow(INVALID_ESPLORA_KEY);
  });

  it('refuses an http esplora URL that is not loopback', async () => {
    const url = `http://${faker.internet.domainName()}/api`;
    const files = fakeConfig({ config: { bitcoin: { esplora: { mainnet: url } } } });
    await expect(loadConfig(files)).rejects.toThrow(CONFIG_MESSAGES.serviceUrl);
  });
});
