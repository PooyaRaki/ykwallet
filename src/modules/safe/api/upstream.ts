// The way to the Safe services, asking for a service the settings lack the first time it is needed.
import type { Address } from 'viem';
import { writeLine } from '#src/core/terminal/painter.ts';
import { readTextLine } from '#src/core/terminal/tty-input.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { serviceUrlSchema } from '#src/core/config/config.schemas.ts';
import type { ConfigSettings } from '#src/core/config/config.types.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { fetchSafeVersion, fetchTransaction } from '#src/modules/safe/api/tx-service.ts';
import { postSignature, fetchQueuedTransaction } from '#src/modules/safe/api/queue-service.ts';
import { withSafeVersion, checkedTransactionJson } from '#src/modules/safe/api/transaction-json.ts';
import {
  MAX_URL_LENGTH,
  HOSTED_CHAIN_NAMES,
  HOSTED_QUEUE_SERVICE,
  HOSTED_TX_SERVICE_PREFIX,
} from '#src/modules/safe/api/api.constants.ts';
import type {
  MissingService,
  ServiceAccount,
  TransactionJson,
  SignatureRequest,
  TransactionRequest,
  UpstreamDependencies,
  QueuedTransactionRequest,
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
 * Says which service is missing, and why it is needed.
 *
 * @param {PromptIo} io - The terminal and stderr.
 * @param {MissingService} service - Which service is missing.
 * @param {string | undefined} reason - Why it is needed, or `undefined` when the command makes that plain.
 */
function announceMissing(io: PromptIo, service: MissingService, reason: string | undefined): void {
  const missing =
    service.kind === 'queueService'
      ? SAFE_API_MESSAGES.queueServiceMissing
      : SAFE_API_MESSAGES.txServiceMissing(service.chainId);
  writeLine(io.stderr, `${EMOJI.settings} ${missing}`, 'heading');
  if (reason !== undefined) {
    writeLine(io.stderr, reason, 'muted');
  }
}

/**
 * Says a service is missing, asks for it, offering Safe's hosted one when there is one, and saves it in the
 * settings of the wallet.
 *
 * @param {UpstreamDependencies} deps - The network and the wallet.
 * @param {MissingService} service - Which service is missing.
 * @param {string} [reason] - Why it is needed, when the command does not make that plain.
 *
 * @returns {Promise<string>} Its URL, without a final `/`.
 * @throws {Error} If the settings cannot be saved.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function askAndSave(deps: UpstreamDependencies, service: MissingService, reason?: string): Promise<string> {
  const { io, settings } = deps.wallet;
  announceMissing(io, service, reason);
  const url = await askServiceUrl(io, service);
  const saved = await settings.update((current) => withService(current, service, url));
  writeLine(io.stderr, `${EMOJI.write} ${SAFE_API_MESSAGES.saved(saved.path)}`, 'success');
  if (saved.apiKey === undefined) {
    writeLine(io.stderr, SAFE_API_MESSAGES.apiKeyReminder, 'muted');
  }
  return url;
}

/**
 * Finds the Transaction Service of a chain in the settings; one not set yet is asked for and saved.
 *
 * @param {UpstreamDependencies} deps - The network and the wallet.
 * @param {number} chainId - The chain.
 * @param {string} [reason] - Why it is needed, said when it is asked for.
 *
 * @returns {Promise<ServiceAccount>} The service and the API key.
 * @throws {Error} If the settings are invalid or cannot be saved.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D at the question.
 */
async function txServiceAccount(deps: UpstreamDependencies, chainId: number, reason?: string): Promise<ServiceAccount> {
  const { apiKey, txServices } = await deps.wallet.settings.load();
  const baseUrl = txServices[String(chainId)] ?? (await askAndSave(deps, { kind: 'txService', chainId }, reason));
  return { baseUrl, apiKey };
}

/**
 * Finds the Queue Service in the settings; when it is not set yet, it is asked for and saved.
 *
 * @param {UpstreamDependencies} deps - The network and the wallet.
 *
 * @returns {Promise<ServiceAccount>} The service and the API key.
 * @throws {Error} If the settings are invalid or cannot be saved.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D at the question.
 */
async function queueServiceAccount(deps: UpstreamDependencies): Promise<ServiceAccount> {
  const { apiKey, queueService } = await deps.wallet.settings.load();
  return { baseUrl: queueService ?? (await askAndSave(deps, { kind: 'queueService' })), apiKey };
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
  return await fetchTransaction(await txServiceAccount(deps, request.chainId), deps.http, request);
}

/**
 * Fetches and checks a pending transaction by its hash alone. The Queue Service, which serves every chain, sends the
 * transaction and its chain; the Safe's version, which it does not send, comes from the Transaction Service of that
 * chain. A service not set yet is asked for and saved first. Neither is trusted: the transaction is refused unless its
 * fields, the chain included, hash to the hash that was asked for, and that is checked before the chain is used.
 *
 * @param {UpstreamDependencies} deps - The network and the wallet.
 * @param {QueuedTransactionRequest} request - The safeTxHash, and the chain it must be on, if the user named one.
 *
 * @returns {Promise<TransactionJson>} The transaction JSON for `ykwallet safe sign`.
 * @throws {Error} If the settings are invalid, or the transaction cannot be fetched, is on another chain than the one
 * named, or is refused.
 */
export async function fetchUpstreamQueuedTransaction(
  deps: UpstreamDependencies,
  request: QueuedTransactionRequest,
): Promise<TransactionJson> {
  const { safeTxHash } = request;
  const transaction = await fetchQueuedTransaction(await queueServiceAccount(deps), deps.http, safeTxHash);
  const { chainId } = transaction;
  if (request.chainId !== undefined && request.chainId !== chainId) {
    throw new Error(SAFE_API_MESSAGES.chainMismatch(safeTxHash, request.chainId, chainId));
  }
  const json = checkedTransactionJson(transaction, { safeTxHash, chainId }, SAFE_API_MESSAGES.queueServiceName);
  const txService = await txServiceAccount(deps, chainId, SAFE_API_MESSAGES.safeVersionNeeded);
  return withSafeVersion(json, await fetchSafeVersion(txService, deps.http, json.safeAddress));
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
  return await postSignature(await queueServiceAccount(deps), deps.http, request);
}
