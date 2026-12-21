import { MAX_MULTISEND_TRANSACTIONS, MAX_TRANSACTION_JSON_BYTES } from '#src/modules/safe/sign/safe/safe.constants.ts';

/** The Spanish text of the Safe transaction. */
export const ES = {
  transactionTitle: 'Transacción de Safe por firmar (compruebe cada línea; importes con punto decimal)',
  field: {
    chain: 'Cadena',
    safe: 'Safe',
    nonce: 'Nonce',
    to: 'Para',
    value: 'Valor',
    operation: 'Operación',
    data: 'Datos',
    call: 'Llamada',
    dataHex: 'Datos (hex)',
    signer: 'Firmante',
  },
  unknownChain: 'cadena desconocida',
  unknownCurrency: 'unidades nativas',
  safeVersion: (version: string): string => `Safe ${version}`,
  byteCount: (count: number): string => `${count} bytes`,
  bytesNotShown: (count: number): string => `${count} bytes no mostrados`,
  noCall: 'ninguna (sin calldata)',
  multiSendCall: (count: number, label: string): string => `MultiSend con ${count} transacciones (${label})`,
  innerTransaction: (operation: string, target: string, value: string, dataBytes: number): string =>
    `${operation} a ${target}, valor ${value}, datos ${dataBytes} bytes`,
  unknownCall: (selectorNote: string, reason: string): string => `desconocida${selectorNote}: ${reason}`,
  selectorNote: (selector: string): string => ` (selector ${selector})`,
  selfTargetNote: '(codificada como 0x0 = el propio Safe)',
  zeroTargetNote: '(la dirección cero: este MultiSend no la redirige al Safe)',
  calldataTooShort: 'el calldata es más corto que un selector de función',
  unknownSelector: 'selector de función desconocido',
  nonCanonicalArguments: 'los argumentos no son una codificación ABI canónica para este selector',
  multiSendNotRun: 'multiSend solo se ejecuta como el Safe mediante un DELEGATECALL a un MultiSend canónico',
  noWarnings: 'Advertencias: ninguna',
  warningPrefix: 'ADVERTENCIA: ',
  configChange: new Map([
    ['addOwnerWithThreshold', 'añade un propietario del Safe y cambia el umbral'],
    ['removeOwner', 'elimina un propietario del Safe y cambia el umbral'],
    ['swapOwner', 'reemplaza a un propietario del Safe'],
    ['changeThreshold', 'cambia el umbral del Safe'],
    ['enableModule', 'activa un módulo del Safe, que puede ejecutar cualquier transacción sin los propietarios'],
    ['disableModule', 'desactiva un módulo del Safe'],
    ['setGuard', 'establece el guard del Safe, que puede bloquear todas las transacciones futuras'],
    [
      'setModuleGuard',
      'establece el guard de módulos del Safe, que puede bloquear o permitir cada transacción futura de los módulos',
    ],
    [
      'setFallbackHandler',
      'establece el fallback handler del Safe, que gestiona cualquier llamada que el Safe no conoce',
    ],
  ]),
  configChangeWarning: (name: string, effect: string): string => `Cambio de configuración del Safe: ${name} ${effect}`,
  unlimitedApproval: (spender: string, amount: bigint, token: string): string =>
    `Aprobación ilimitada o excesiva: ${spender} puede gastar ${amount} unidades de ${token}`,
  innerWarning: (number: number, warning: string): string => `MultiSend #${number}: ${warning}`,
  unknownCalldata: (selector: string): string =>
    `Calldata desconocido (selector ${selector}): esta herramienta no puede mostrar qué hace la llamada`,
  noSelector: 'ninguno',
  selfCall: 'La transacción llama al propio Safe (un cambio de configuración del Safe)',
  gasPriceWarning: (gasPrice: bigint): string =>
    `gasPrice distinto de cero (${gasPrice}): el Safe paga al ejecutor un reembolso de gas, que puede vaciar los fondos`,
  gasTokenWarning: (token: string): string =>
    `gasToken distinto de cero (${token}): el reembolso de gas se paga en este token`,
  refundReceiverWarning: (receiver: string): string =>
    `refundReceiver distinto de cero (${receiver}): el reembolso de gas va a esta dirección en lugar de al ejecutor`,
  delegateCallTarget: (to: string): string =>
    `DELEGATECALL a ${to} rechazado: solo se permite un DELEGATECALL a los contratos canónicos de Safe ` +
    'MultiSend y MultiSendCallOnly, porque el código del destino se ejecuta como el Safe y puede tomar su control',
  delegateCallData: (to: string): string =>
    `DELEGATECALL a ${to} rechazado: su calldata no es una llamada multiSend canónica`,
  innerDelegateCall: (number: number, to: string): string =>
    `MultiSend #${number} es un DELEGATECALL a ${to}; se rechaza, porque su código se ejecutaría como el Safe`,
  malformedMultiSend: 'Contenido de MultiSend mal formado',
  tooManyTransactions: `El contenido de MultiSend tiene más de ${MAX_MULTISEND_TRANSACTIONS} transacciones`,
  jsonTooLarge: `El JSON de la transacción supera los ${MAX_TRANSACTION_JSON_BYTES} bytes`,
  invalidJson: 'La transacción no es un JSON válido',
  duplicateKey: (key: string): string => `Clave duplicada en el JSON de la transacción: ${key}`,
  hashMismatch: (given: string, computed: string): string =>
    `El safeTxHash de la transacción (${given}) no coincide con el hash calculado a partir de sus campos (${computed}); ` +
    'no se firmará',
};
