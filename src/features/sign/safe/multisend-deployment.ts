import type { Address } from 'viem';
import type { MultiSendDeployment } from '#src/features/sign/safe/safe.types.ts';
import { MULTISEND_DEPLOYMENTS } from '#src/features/sign/safe/multisend-deployments.constants.ts';

/**
 * Looks an address up among the published Safe MultiSend and MultiSendCallOnly deployments.
 *
 * @param {Address} address - The address, in any letter case.
 *
 * @returns {MultiSendDeployment | undefined} The deployment, or `undefined` when the address is not one.
 */
export function findMultiSendDeployment(address: Address): MultiSendDeployment | undefined {
  return MULTISEND_DEPLOYMENTS.get(address.toLowerCase());
}
