import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { randomBytes } from 'node:crypto';
import { expect, describe, test as it } from 'vitest';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { FakeConfigKeyStore } from '#src/testing/fake-config-key-store.ts';
import { DEFAULT_ESPLORA, DEFAULT_CONFIG_FILE } from '#src/core/config/config.constants.ts';
import type { AppConfig, ConfigFile, ConfigSources } from '#src/core/config/config.types.ts';
import { fakeApiKey, fakeChainId, fakeServiceUrl, fakeUnsupportedLanguage } from '#src/testing/faker.ts';

/** How the configuration refuses a key of `txServices` that is no chain id. */
const INVALID_CHAIN_KEY = /^Invalid configuration: .*txServices/su;

/** How the configuration refuses an unknown key inside `bitcoin`. */
const INVALID_BITCOIN_KEY = /^Invalid configuration: .*bitcoin/su;

/** How the configuration refuses an unknown key inside `bitcoin.esplora`. */
const INVALID_ESPLORA_KEY = /^Invalid configuration: .*esplora/su;
/**
 * Loads the configuration as a run would, with a card that is never asked for (the file is plain).
 *
 * @param {ConfigSources} sources - The environment, the home directory and the files.
 *
 * @returns {Promise<AppConfig>} The configuration.
 */
function loadConfig(sources: ConfigSources): Promise<AppConfig> {
  return createConfigModule(sources, new FakeConfigKeyStore(), randomBytes).load();
}

/**
 * Changes the configuration as a run would, with no terminal to offer encryption on.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the files.
 * @param {(file: ConfigFile) => ConfigFile} change - The change.
 *
 * @returns {Promise<AppConfig>} The configuration after the change.
 */
function updateConfig(sources: ConfigSources, change: (file: ConfigFile) => ConfigFile): Promise<AppConfig> {
  return createConfigModule(sources, new FakeConfigKeyStore(), randomBytes).update(change);
}

describe('loadConfig', () => {
  it('reads the services, drops the final slashes of the URLs, and takes the API key from the environment', async () => {
    const chainId = String(fakeChainId());
    const txService = fakeServiceUrl();
    const queueService = fakeServiceUrl();
    const apiKey = fakeApiKey();
    const config = { txServices: { [chainId]: `${txService}/` }, queueService: `${queueService}//` };
    const { sources, configPath } = fakeConfig({ config, environment: { YKWALLET_API_KEY: apiKey } });
    expect(await loadConfig(sources)).toStrictEqual({
      language: undefined,
      mode: 'offline',
      txServices: { [chainId]: txService },
      queueService,
      bitcoin: { network: 'mainnet', esplora: DEFAULT_ESPLORA },
      encryptionPrompt: undefined,
      apiKey,
      path: configPath,
    });
  });

  it('accepts an empty configuration, offline and without an API key', async () => {
    const { sources, configPath } = fakeConfig({ config: {} });
    expect(await loadConfig(sources)).toStrictEqual({
      ...DEFAULT_CONFIG_FILE,
      apiKey: undefined,
      path: configPath,
    });
  });

  it.each(['offline', 'online'])('reads the mode %s', async (mode) => {
    const { sources } = fakeConfig({ config: { mode } });
    expect((await loadConfig(sources)).mode).toBe(mode);
  });

  it.each(['Online', '', true])('refuses the mode %j', async (mode) => {
    const { sources } = fakeConfig({ config: { mode } });
    await expect(loadConfig(sources)).rejects.toThrow(CONFIG_MESSAGES.modeFormat);
  });

  it.each(['localhost', '127.0.0.1', '[::1]'])('accepts plain http to %s', async (host) => {
    const queueService = `http://${host}:${faker.internet.port()}`;
    const { sources } = fakeConfig({ config: { queueService } });
    expect((await loadConfig(sources)).queueService).toBe(queueService);
  });

  it.each([
    ['plain http to another machine', `http://${faker.internet.domainName()}`],
    ['another scheme', `ftp://${faker.internet.domainName()}`],
    ['text that is no URL', faker.lorem.word()],
  ])('refuses %s', async (_name, queueService) => {
    const { sources } = fakeConfig({ config: { queueService } });
    await expect(loadConfig(sources)).rejects.toThrow(CONFIG_MESSAGES.serviceUrl);
  });

  it.each(['0', '01', '-1', '1.5', 'eth'])('refuses the chain id %s as a key of txServices', async (chainId) => {
    const { sources } = fakeConfig({ config: { txServices: { [chainId]: fakeServiceUrl() } } });
    await expect(loadConfig(sources)).rejects.toThrow(INVALID_CHAIN_KEY);
  });
});

describe('loadConfig language', () => {
  it.each(LOCALES)('reads the language %s, and keeps it when something else changes', async (language) => {
    const { sources } = fakeConfig({ config: { language } });
    expect((await loadConfig(sources)).language).toBe(language);
    await updateConfig(sources, (file) => ({ ...file, mode: 'online' }));
    expect((await loadConfig(sources)).language).toBe(language);
  });

  it.each([fakeUnsupportedLanguage(), '', true])('refuses the language %j', async (language) => {
    const { sources } = fakeConfig({ config: { language } });
    await expect(loadConfig(sources)).rejects.toThrow(CONFIG_MESSAGES.languageFormat(LOCALES.join(', ')));
  });
});

describe('loadConfig refusals', () => {
  it('refuses an API key in the file, whatever its value, and points to YKWALLET_API_KEY', async () => {
    const apiKey = faker.helpers.arrayElement([fakeApiKey(), '', null, faker.number.int()]);
    const { sources } = fakeConfig({ config: { queueService: fakeServiceUrl(), apiKey } });
    await expect(loadConfig(sources)).rejects.toThrow(`Invalid configuration: ✖ ${CONFIG_MESSAGES.apiKeyInFile}`);
  });

  it('refuses an API key in the file even when YKWALLET_API_KEY is set', async () => {
    const config = { apiKey: fakeApiKey() };
    const { sources } = fakeConfig({ config, environment: { YKWALLET_API_KEY: fakeApiKey() } });
    await expect(loadConfig(sources)).rejects.toThrow(CONFIG_MESSAGES.apiKeyInFile);
  });

  it('refuses an unknown key, so a typo is not silently ignored', async () => {
    const { sources } = fakeConfig({ config: { [faker.string.alpha(12)]: fakeServiceUrl() } });
    await expect(loadConfig(sources)).rejects.toThrow('Invalid configuration');
  });

  it('refuses a file that is not JSON, naming it', async () => {
    const { sources, configPath } = fakeConfig({ config: `{${faker.lorem.word()}` });
    await expect(loadConfig(sources)).rejects.toThrow(CONFIG_MESSAGES.configNotJson(configPath));
  });
});

describe('loadConfig file', () => {
  it('is offline without services when there is no file', async () => {
    const { sources, configPath } = fakeConfig();
    expect(await loadConfig(sources)).toStrictEqual({
      language: undefined,
      mode: 'offline',
      txServices: {},
      queueService: undefined,
      bitcoin: { network: 'mainnet', esplora: DEFAULT_ESPLORA },
      encryptionPrompt: undefined,
      apiKey: undefined,
      path: configPath,
    });
  });

  it('looks in $XDG_CONFIG_HOME when it is an absolute path', async () => {
    const configHome = faker.system.directoryPath();
    const { sources } = fakeConfig({ config: {}, environment: { XDG_CONFIG_HOME: configHome } });
    expect((await loadConfig(sources)).path).toBe(join(configHome, 'ykwallet', 'config.json'));
  });

  it.each(['', faker.system.directoryPath().slice(1)])(
    'looks in ~/.config when $XDG_CONFIG_HOME is %j',
    async (home) => {
      const { sources, configPath } = fakeConfig({ config: {}, environment: { XDG_CONFIG_HOME: home } });
      expect((await loadConfig(sources)).path).toBe(configPath);
    },
  );

  it('passes on any other error reading the file', async () => {
    const message = faker.lorem.sentence();
    const { sources } = fakeConfig({ config: {} });
    const files = { ...sources.files, readText: (): Promise<string> => Promise.reject(new Error(message)) };
    const broken: ConfigSources = { ...sources, files };
    await expect(loadConfig(broken)).rejects.toThrow(message);
  });
});

describe('loadConfig API key', () => {
  it('ignores an empty YKWALLET_API_KEY', async () => {
    const { sources } = fakeConfig({ config: {}, environment: { YKWALLET_API_KEY: '' } });
    expect((await loadConfig(sources)).apiKey).toBeUndefined();
  });

  it.each([
    ['a space', `${fakeApiKey()} ${fakeApiKey()}`],
    ['a newline', `${fakeApiKey()}\n`],
    ['a non-ASCII character', `${fakeApiKey()}é`],
  ])('refuses a YKWALLET_API_KEY with %s, without showing it', async (_name, apiKey) => {
    const { sources } = fakeConfig({ config: {}, environment: { YKWALLET_API_KEY: apiKey } });
    const failure = loadConfig(sources);
    await expect(failure).rejects.toThrow(`Invalid environment: ✖ ${CONFIG_MESSAGES.apiKeyFormat}`);
    await expect(failure).rejects.not.toThrow(apiKey);
  });
});

describe('updateConfig', () => {
  it('writes the change over the defaults when there is no file, as indented JSON', async () => {
    const { sources, configPath, text } = fakeConfig();
    const queueService = fakeServiceUrl();
    const config = await updateConfig(sources, (file) => ({ ...file, mode: 'online', queueService }));
    const bitcoin = { network: 'mainnet', esplora: DEFAULT_ESPLORA };
    expect(config).toStrictEqual({
      language: undefined,
      mode: 'online',
      txServices: {},
      queueService,
      bitcoin,
      encryptionPrompt: undefined,
      apiKey: undefined,
      path: configPath,
    });
    expect(text()).toBe(`${JSON.stringify({ mode: 'online', txServices: {}, queueService, bitcoin }, null, 2)}\n`);
  });

  it('keeps what the change leaves alone', async () => {
    const chainId = String(fakeChainId());
    const txService = fakeServiceUrl();
    const { sources } = fakeConfig({ config: { mode: 'online', txServices: { [chainId]: txService } } });
    const config = await updateConfig(sources, (file) => ({ ...file, mode: 'offline' }));
    expect(config.txServices).toStrictEqual({ [chainId]: txService });
    expect(await loadConfig(sources)).toStrictEqual(config);
  });

  it('writes nothing when the change is invalid', async () => {
    const original = { mode: 'online' };
    const { sources, text } = fakeConfig({ config: original });
    const queueService = `ftp://${faker.internet.domainName()}`;
    await expect(updateConfig(sources, (file) => ({ ...file, queueService }))).rejects.toThrow(
      CONFIG_MESSAGES.serviceUrl,
    );
    expect(text()).toBe(JSON.stringify(original));
  });

  it('refuses to change a file that is already invalid', async () => {
    const { sources } = fakeConfig({ config: { apiKey: fakeApiKey() } });
    await expect(updateConfig(sources, (file) => file)).rejects.toThrow(CONFIG_MESSAGES.apiKeyInFile);
  });
});

describe('loadConfig bitcoin', () => {
  it('defaults bitcoin to mainnet and mempool.space', async () => {
    const { sources } = fakeConfig({ config: {} });
    expect((await loadConfig(sources)).bitcoin).toStrictEqual({
      network: 'mainnet',
      esplora: { mainnet: 'https://mempool.space/api', signet: 'https://mempool.space/signet/api' },
    });
  });

  it('fills the esplora defaults when only the network is given', async () => {
    const { sources } = fakeConfig({ config: { bitcoin: { network: 'signet' } } });
    expect((await loadConfig(sources)).bitcoin).toStrictEqual({ network: 'signet', esplora: DEFAULT_ESPLORA });
  });

  it('reads a signet network and a custom esplora URL', async () => {
    const signet = fakeServiceUrl();
    const { sources } = fakeConfig({ config: { bitcoin: { network: 'signet', esplora: { signet: `${signet}/` } } } });
    expect((await loadConfig(sources)).bitcoin).toStrictEqual({
      network: 'signet',
      esplora: { mainnet: DEFAULT_ESPLORA.mainnet, signet },
    });
  });

  it.each(['testnet', 'Mainnet', ''])('refuses the bitcoin network %j', async (network) => {
    const { sources } = fakeConfig({ config: { bitcoin: { network } } });
    await expect(loadConfig(sources)).rejects.toThrow(CONFIG_MESSAGES.bitcoinNetworkFormat);
  });

  it('refuses an unknown key inside bitcoin', async () => {
    const { sources } = fakeConfig({ config: { bitcoin: { [faker.lorem.word()]: faker.lorem.word() } } });
    await expect(loadConfig(sources)).rejects.toThrow(INVALID_BITCOIN_KEY);
  });

  it('refuses an unknown network inside esplora', async () => {
    const { sources } = fakeConfig({ config: { bitcoin: { esplora: { testnet: fakeServiceUrl() } } } });
    await expect(loadConfig(sources)).rejects.toThrow(INVALID_ESPLORA_KEY);
  });

  it('refuses an http esplora URL that is not loopback', async () => {
    const url = `http://${faker.internet.domainName()}/api`;
    const { sources } = fakeConfig({ config: { bitcoin: { esplora: { mainnet: url } } } });
    await expect(loadConfig(sources)).rejects.toThrow(CONFIG_MESSAGES.serviceUrl);
  });
});
