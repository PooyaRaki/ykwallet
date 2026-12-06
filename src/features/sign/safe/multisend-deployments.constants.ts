import type { MultiSendDeployment } from '#src/features/sign/safe/safe.types.ts';

/**
 * Every published Safe MultiSend and MultiSendCallOnly deployment, keyed by lower-case address: the only contracts
 * `yksafe sign` lets a Safe DELEGATECALL. From safe-global/safe-deployments (`src/assets/v<version>/multi_send.json` and
 * `multi_send_call_only.json`: the canonical, eip155 and zksync deployments). Only the 1.5.0 contracts replace an inner
 * `to` of `address(0)` with `address(this)`, the Safe (`to := or(to, mul(iszero(to), address()))` in their source).
 */
export const MULTISEND_DEPLOYMENTS: ReadonlyMap<string, MultiSendDeployment> = new Map([
  ['0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761', { label: 'Safe MultiSend 1.3.0', defaultsZeroToSelf: false }],
  ['0x998739bfdaadde7c933b942a68053933098f9eda', { label: 'Safe MultiSend 1.3.0', defaultsZeroToSelf: false }],
  ['0x0dfcccb95225ffb03c6fbb2559b530c2b7c8a912', { label: 'Safe MultiSend 1.3.0', defaultsZeroToSelf: false }],
  ['0x40a2accbd92bca938b02010e17a5b8929b49130d', { label: 'Safe MultiSendCallOnly 1.3.0', defaultsZeroToSelf: false }],
  ['0xa1dabef33b3b82c7814b6d82a79e50f4ac44102b', { label: 'Safe MultiSendCallOnly 1.3.0', defaultsZeroToSelf: false }],
  ['0xf220d3b4dfb23c4ade8c88e526c1353abacbc38f', { label: 'Safe MultiSendCallOnly 1.3.0', defaultsZeroToSelf: false }],
  ['0x38869bf66a61cf6bdb996a6ae40d5853fd43b526', { label: 'Safe MultiSend 1.4.1', defaultsZeroToSelf: false }],
  ['0x309d0b190fecca8e1d5d8309a16f7e3cb133e885', { label: 'Safe MultiSend 1.4.1', defaultsZeroToSelf: false }],
  ['0x9641d764fc13c8b624c04430c7356c1c7c8102e2', { label: 'Safe MultiSendCallOnly 1.4.1', defaultsZeroToSelf: false }],
  ['0x0408ef011960d02349d50286d20531229bcef773', { label: 'Safe MultiSendCallOnly 1.4.1', defaultsZeroToSelf: false }],
  ['0x218543288004cd07832472d464648173c77d7eb7', { label: 'Safe MultiSend 1.5.0', defaultsZeroToSelf: true }],
  ['0xa83c336b20401af773b6219ba5027174338d1836', { label: 'Safe MultiSendCallOnly 1.5.0', defaultsZeroToSelf: true }],
]);
