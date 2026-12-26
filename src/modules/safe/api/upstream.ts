// The way to the Safe services, asking for a service the settings lack the first time it is needed.
import type { Hex, Address } from 'viem';
import { writeLine } from '#src/core/terminal/painter.ts';
import { readTextLine } from '#src/core/terminal/tty-input.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { serviceUrlSchema } from '#src/core/config/config.schemas.ts';
import type { ConfigSettings } from '#src/core/config/config.types.ts';
import { postSignature } from '#src/modules/safe/api/queue-service.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { fetchSignatures, fetchTransaction } from '#src/modules/safe/api/tx-service.ts';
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
 * Puts a service's URL into the settings.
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
 * Says a service is missing, asks for it, offering Safe's hosted one when there is one, and saves it in the
 * settings of the wallet.
 *
 * @param {UpstreamDependencies} deps - The network and the wallet.
 * @param {MissingService} service - Which service is missing.
 *
 * @returns {Promise<string>} Its URL, without a final `/`.
 * @throws {Error} If the settings cannot be saved.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function askAndSave(deps: UpstreamDependencies, service: MissingService): Promise<string> {
  const { io, settings } = deps.wallet;
  const missing =
    service.kind === 'queueService'
      ? SAFE_API_MESSAGES.queueServiceMissing
      : SAFE_API_MESSAGES.txServiceMissing(service.chainId);
  writeLine(io.stderr, `${EMOJI.settings} ${missing}`, 'heading');
  const url = await askServiceUrl(io, service);
  const saved = await settings.update((current) => withService(current, service, url));
  writeLine(io.stderr, `${EMOJI.write} ${SAFE_API_MESSAGES.saved(saved.path)}`, 'success');
  if (saved.apiKey === undefined) {
    writeLine(io.stderr, SAFE_API_MESSAGES.apiKeyReminder, 'muted');
  }
  return url;
}

/**
 * Fetches and checks a pending transaction from the Transaction Service of its chain (see `fetchTransaction`). A
 * chain without a service is asked for and saved first.
 *
 * @param {UpstreamDependencies} deps - The network and the wallet.
 * @param {TransactionRequest} request - The safeTxHash and the chain.
 *
 * @returns {Promise<TransactionJson>} The transaction JSON for `ykwallet safe sign`.
 * @throws {Error} If the settings are invalid, or the transaction cannot be fetched or is refused.
 */
export async function fetchUpstreamTransaction(
  deps: UpstreamDependencies,
  request: TransactionRequest,
): Promise<TransactionJson> {
  const { apiKey, txServices } = await deps.wallet.settings.load();
  const { chainId } = request;
  const baseUrl = txServices[String(chainId)] ?? (await askAndSave(deps, { kind: 'txService', chainId }));
  return await fetchTransaction({ baseUrl, apiKey }, deps.http, request);
}

/**
 * Fetches the signatures the Transaction Service of the chain holds for a transaction (see `fetchSignatures`). A chain
 * without a service is not asked for: no network is used then.
 *
 * @param {UpstreamDependencies} deps - The network and the wallet.
 * @param {TransactionRequest} request - The safeTxHash and the chain.
 *
 * @returns {Promise<readonly Hex[] | undefined>} The signatures, not checked; `undefined` when the chain has no service.
 * @throws {Error} If the settings are invalid, the service cannot be reached, or its answer is invalid.
 */
export async function fetchUpstreamSignatures(
  deps: UpstreamDependencies,
  request: TransactionRequest,
): Promise<readonly Hex[] | undefined> {
  const { apiKey, txServices } = await deps.wallet.settings.load();
  const baseUrl = txServices[String(request.chainId)];
  return baseUrl === undefined ? undefined : await fetchSignatures({ baseUrl, apiKey }, deps.http, request.safeTxHash);
}

/**
 * Adds a signature on the Queue Service (see `postSignature`). Without a Queue Service, one is asked for and saved
 * first.
 *
 * @param {UpstreamDependencies} deps - The network and the wallet.
 * @param {SignatureRequest} request - The safeTxHash and the signature.
 *
 * @returns {Promise<readonly Address[]>} The owners whose confirmations the service added.
 * @throws {Error} If the settings are invalid or the service refuses the signature.
 */
export async function postUpstreamSignature(
  deps: UpstreamDependencies,
  request: SignatureRequest,
): Promise<readonly Address[]> {
  const { apiKey, queueService } = await deps.wallet.settings.load();
  const baseUrl = queueService ?? (await askAndSave(deps, { kind: 'queueService' }));
  return await postSignature({ baseUrl, apiKey }, deps.http, request);
}
