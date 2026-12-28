import { PW3_MAX_LENGTH, PW3_MIN_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';

/** The Spanish text of a YubiKey's OpenPGP card. */
export const ES = {
  emptySlot: 'La ranura de firma está vacía (ejecute primero ykwallet setup)',
  notEthereumKey:
    'La ranura de firma de esta YubiKey contiene una clave que no es de Ethereum (por ejemplo, una clave GPG). Ejecute ' +
    'ykwallet setup para reemplazarla por su clave de Ethereum.',
  emptyBitcoinSlot:
    'Esta YubiKey no tiene clave de Bitcoin. Vuelva a ejecutar ykwallet setup con su frase semilla para añadirla.',
  notBitcoinKey:
    'La ranura de autenticación de esta YubiKey contiene una clave que no es de Bitcoin (por ejemplo, una clave SSH ' +
    'o GPG). Ejecute ykwallet setup para reemplazarla por su clave de Bitcoin.',
  bitcoinSignatureMismatch: 'La firma de la YubiKey no se verifica con su clave de Bitcoin; no se ha enviado nada',
  notYubiKey: 'La tarjeta no es una YubiKey (GET VERSION rechazado)',
  kdfMissing: 'La tarjeta no ha informado de su configuración de KDF; no se enviará el PIN',
  kdfReadFailed: (reason: string): string => `No se ha podido leer la configuración de KDF: ${reason}`,
  firmwareContext: 'versión del firmware',
  oldFirmware: (version: string, minimum: string): string =>
    `El firmware ${version} es vulnerable a EUCLEAK (YSA-2024-03): la clave de firma se puede extraer con acceso ` +
    `físico; use una YubiKey con firmware ${minimum} o posterior`,
  touchPolicy: (policy: string): string =>
    `La política de toque para firmas es ${policy}: cada firma debe exigir un toque (establézcala en on o fixed)`,
  authenticationTouchPolicy: (policy: string): string =>
    `La política de toque de la clave de Bitcoin es ${policy}: cada firma debe exigir un toque (establézcala en on o fixed)`,
  pinValidForMany: 'El PIN sigue siendo válido para varias firmas: haga que solo sea válido para una firma',
  kdfOff:
    'El hash del PIN (KDF) está desactivado: el PIN viaja por USB sin cifrar; actívelo con gpg --card-edit, luego ' +
    'admin y kdf-setup, y establezca nuevos PIN justo después (kdf-setup los restablece)',
  policyRefused: (violations: string): string => `política de la tarjeta: ${violations}`,
  oldFirmwareOverrideHint: ' (para permitirlo de todos modos, use --i-accept-old-firmware)',
  pinBlocked:
    'El PIN de usuario está bloqueado; desbloquéelo con el PIN de administrador: ejecute ykwallet config unblock-pin',
  pinBlockedKdfOff:
    'El PIN de usuario está bloqueado y ykwallet no puede desbloquearlo porque el hash del PIN (KDF) está desactivado; ' +
    'desbloquéelo con el PIN de administrador: gpg --card-edit, luego admin, passwd y la opción 2 (ambos PIN viajan ' +
    'por USB sin cifrar)',
  adminPinBlocked:
    'El PIN de administrador está bloqueado, así que es posible que alguien haya intentado adivinarlo; la tarjeta ya ' +
    'solo se puede borrar: ejecute ykwallet setup, que ofrece borrarla',
  bothPinsBlocked:
    'El PIN de usuario y el PIN de administrador están bloqueados; la tarjeta ya solo se puede borrar: ejecute ' +
    'ykwallet setup, que ofrece borrarla',
  adminPinPrompt: 'PIN de administrador de la YubiKey: ',
  adminPinLabel: 'PIN de administrador',
  adminPinLength: `El PIN de administrador debe tener entre ${PW3_MIN_LENGTH} y ${PW3_MAX_LENGTH} bytes`,
  pinName: { user: 'PIN de usuario', admin: 'PIN de administrador' },
  newPinPrompt: (name: string): string => `Nuevo ${name}: `,
  newPinRepeatPrompt: (name: string): string => `Repita el nuevo ${name}: `,
  newPinLabel: (name: string): string => `Nuevo ${name}`,
  newPinLength: (name: string, minLength: number, maxLength: number): string =>
    `El nuevo ${name} debe tener entre ${minLength} y ${maxLength} bytes`,
  newPinIsFactory: (name: string): string => `El nuevo ${name} no debe ser el de fábrica`,
  wrongAdminPin: 'PIN de administrador incorrecto',
  adminTriesLabel: 'Intentos restantes del PIN de administrador',
};
