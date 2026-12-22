// The way to the Safe services: refused in offline mode, and asking for a service the configuration lacks the first
// time it is needed, when there is a terminal to ask on.
import type { Address } from 'viem';
import { writeLine } from '#src/core/terminal/painter.ts';
import { MODE } from '#src/core/config/config.constants.ts';
import { readTextLine } from '#src/core/terminal/tty-input.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { serviceUrlSchema } from '#src/core/config/config.schemas.ts';
import { fetchTransaction } from '#src/modules/safe/api/tx-service.ts';
import { postSignature } from '#src/modules/safe/api/queue-service.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import type { PromptIo, PromptContext } from '#src/core/terminal/terminal.types.ts';
import type { AppConfig, ConfigModule, ConfigSettings } from '#src/core/config/config.types.ts';
import {
  MAX_URL_LENGTH,
  HOSTED_CHAIN_NAMES,
  HOSTED_QUEUE_SERVICE,
  HOSTED_TX_SERVICE_PREFIX,
} from '#src/modules/safe/api/api.constants.ts';
import type {
  MissingService,
  TransactionJson,
  SignatureRequest,
  TransactionRequest,
  UpstreamDependencies,
} from '#src/modules/safe/api/api.types.ts';

/**
 * Asks for a service's URL until a valid one is typed; Enter takes Safe's hosted one, when there is one.
 *
 * @param {PromptIo} io - The terminal and stderr.
 * @param {MissingService} service - Which service is asked for.
 *
 * @returns {Promise<string>} The URL, without a final `/`.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function askServiceUrl(io: PromptIo, service: MissingService): Promise<string> {
  const name = service.kind === 'txService' ? HOSTED_CHAIN_NAMES.get(service.chainId) : undefined;
  const hosted = name === undefined ? undefined : `${HOSTED_TX_SERVICE_PREFIX}${name}`;
  const [question, suggested] =
    service.kind === 'queueService'
      ? [SAFE_API_MESSAGES.queueServicePrompt, HOSTED_QUEUE_SERVICE]
      : [SAFE_API_MESSAGES.txServicePrompt(service.chainId), hosted];
  const typed = await readTextLine(io.terminal, io.stderr, {
    prompt: SAFE_API_MESSAGES.urlPrompt(question, suggested),
    label: SAFE_API_MESSAGES.urlLabel,
    maxLength: MAX_URL_LENGTH,
  });
  const parsed = serviceUrlSchema.safeParse(typed === '' ? (suggested ?? '') : typed);
  if (parsed.success) {
    return parsed.data;
  }
  const reason = parsed.error.issues[0]?.message ?? '';
  writeLine(io.stderr, `${EMOJI.alert} ${SAFE_API_MESSAGES.invalidUrl(reason)}`, 'warning');
  return await askServiceUrl(io, service);
}

/**
 * Puts a service's URL into the configuration file.
 *
 * @param {ConfigSettings} settings - The settings.
 * @param {MissingService} service - Which service.
 * @param {string} url - Its URL.
 *
 * @returns {ConfigSettings} The settings with the service.
 */
function withService(settings: ConfigSettings, service: MissingService, url: string): ConfigSettings {
  return service.kind === 'queueService'
    ? { ...settings, queueService: url }
    : { ...settings, txServices: { ...settings.txServices, [String(service.chainId)]: url } };
}

/**
 * Announces which service is missing, on the terminal it will be asked on.
 *
 * @param {PromptIo | undefined} io - The terminal, or `undefined` when there is none to ask on.
 * @param {MissingService} service - Which service is missing.
 *
 * @returns {PromptIo} The terminal.
 * @throws {Error} Without a terminal: the error names the missing service.
 */
function announceMissing(io: PromptIo | undefined, service: MissingService): PromptIo {
  const isQueue = service.kind === 'queueService';
  if (io === undefined) {
    throw new Error(isQueue ? SAFE_API_MESSAGES.noQueueService : SAFE_API_MESSAGES.noTxService(service.chainId));
  }
  const missing = isQueue ? SAFE_API_MESSAGES.queueServiceMissing : SAFE_API_MESSAGES.txServiceMissing(service.chainId);
  writeLine(io.stderr, `${EMOJI.settings} ${missing}`, 'heading');
  return io;
}

/**
 * Asks for a missing service, offering Safe's hosted one when there is one, and saves it in the configuration file.
 *
 * @param {UpstreamDependencies} deps - The configuration and the terminal.
 * @param {MissingService} service - Which service is missing.
 *
 * @returns {Promise<AppConfig>} The configuration with the service.
 * @throws {Error} Without a terminal to ask on, or if the file cannot be written.
 */
async function askAndSave(deps: UpstreamDependencies, service: MissingService): Promise<AppConfig> {
  const io = announceMissing(deps.prompts?.io, service);
  const url = await askServiceUrl(io, service);
  const config = await deps.config.update((settings) => withService(settings, service, url), deps.prompts);
  writeLine(io.stderr, `${EMOJI.write} ${SAFE_API_MESSAGES.saved(config.path)}`, 'success');
  if (config.apiKey === undefined) {
    writeLine(io.stderr, SAFE_API_MESSAGES.apiKeyReminder, 'muted');
  }
  return config;
}

/**
 * Loads the configuration, refusing in offline mode. A command can call it before asking for anything that needs a
 * Safe service, so the user learns the mode first.
 *
 * @param {ConfigModule<PromptContext>} config - The configuration.
 * @param {PromptContext} [prompts] - The open interactive phase, for the PIN of an encrypted configuration.
 *
 * @returns {Promise<AppConfig>} The configuration, online.
 * @throws {Error} In offline mode (naming `ykwallet mode online`), or if the configuration is invalid.
 */
export async function loadOnlineConfig(
  config: ConfigModule<PromptContext>,
  prompts?: PromptContext,
): Promise<AppConfig> {
  const loaded = await config.load(prompts);
  if (loaded.mode !== MODE.ONLINE) {
    throw new Error(SAFE_API_MESSAGES.offline);
  }
  return loaded;
}

/**
 * Fetches and checks a pending transaction from the Transaction Service of its chain (see `fetchTransaction`), online
 * only. A chain without a service is asked for and saved first, when there is a terminal.
 *
 * @param {UpstreamDependencies} deps - The configuration, the network and the terminal.
 * @param {TransactionRequest} request - The safeTxHash and the chain.
 *
 * @returns {Promise<TransactionJson>} The transaction JSON for `ykwallet safe sign`.
 * @throws {Error} In offline mode, without a service and a terminal, or if the transaction cannot be fetched or is
 * refused.
 */
export async function fetchUpstreamTransaction(
  deps: UpstreamDependencies,
  request: TransactionRequest,
): Promise<TransactionJson> {
  const config = await loadOnlineConfig(deps.config, deps.prompts);
  const ready =
    config.txServices[String(request.chainId)] === undefined
      ? await askAndSave(deps, { kind: 'txService', chainId: request.chainId })
      : config;
  return await fetchTransaction(ready, deps.http, request);
}

/**
 * Adds a signature on the Queue Service (see `postSignature`), online only. Without a Queue Service, one is asked for
 * and saved first, when there is a terminal.
 *
 * @param {UpstreamDependencies} deps - The configuration, the network and the terminal.
 * @param {SignatureRequest} request - The safeTxHash and the signature.
 *
 * @returns {Promise<readonly Address[]>} The owners whose confirmations the service added.
 * @throws {Error} In offline mode, without a service and a terminal, or if the service refuses the signature.
 */
export async function postUpstreamSignature(
  deps: UpstreamDependencies,
  request: SignatureRequest,
): Promise<readonly Address[]> {
  const config = await loadOnlineConfig(deps.config, deps.prompts);
  const ready = config.queueService === undefined ? await askAndSave(deps, { kind: 'queueService' }) : config;
  return await postSignature(ready, deps.http, request);
}
