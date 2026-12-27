/** The Spanish text of the YubiKey device layer. */
export const ES = {
  notFound: 'No se ha encontrado ninguna YubiKey. Ejecute: gpgconf --kill scdaemon',
  noUsable:
    'No se ha encontrado ninguna YubiKey utilizable. Si gpg está en ejecución, ejecute: gpgconf --kill scdaemon',
  gone: (readerName: string): string => `La YubiKey del lector «${readerName}» ya no está conectada`,
  discoveredTitle: 'YubiKeys encontradas',
  usingTitle: 'YubiKey en uso',
  unavailable: (reason: string): string => `no disponible: ${reason}`,
  emptySlotLabel: 'ranura de firma vacía',
  keyOnCardLabel: 'clave en la tarjeta',
  keyDetails: (serial: string, firmware: string): string => `n.º de serie ${serial}  firmware ${firmware}`,
  signerNotFound: (signer: string): string =>
    `Ninguna de las YubiKeys encontradas tiene la dirección de firmante ${signer}`,
  duplicateIdentity:
    'Dos dispositivos conectados indican el mismo número de serie o la misma dirección; operación rechazada (posible ' +
    'dispositivo falsificado)',
  singleKeyPrompt: (hint: string): string => `¿Usar esta YubiKey? [${hint}]: `,
  selectKeyPrompt: (count: number): string => `Seleccione una YubiKey [1-${count}]: `,
  keyChoiceLabel: 'Elección de YubiKey',
  noKeySelected: 'No se ha seleccionado ninguna YubiKey',
  noCompliantKey: 'Ninguna YubiKey conectada cumple la política de la tarjeta; el motivo aparece en la lista de arriba',
  pinTriesLabel: 'Intentos de PIN restantes',
  lastPinTryPrompt:
    'Solo queda 1 intento de PIN: un PIN incorrecto bloquea el PIN. Escriba "yes" para introducir el PIN (cualquier ' +
    'otra respuesta cancela): ',
  finalPinTryPrompt:
    'Solo queda 1 intento de PIN y el PIN de administrador está bloqueado: un PIN incorrecto bloquea el PIN ' +
    'definitivamente y la tarjeta, con sus claves, ya solo se podrá borrar. Escriba "yes" para introducir el PIN ' +
    '(cualquier otra respuesta cancela): ',
  lastAdminPinTryPrompt:
    'Solo queda 1 intento del PIN de administrador: un PIN incorrecto lo bloquea definitivamente y la tarjeta, con sus ' +
    'claves, ya solo se podrá borrar. Escriba "yes" para introducir el PIN de administrador (cualquier otra respuesta ' +
    'cancela): ',
  pinNotBlocked: 'El PIN de usuario de esta YubiKey no está bloqueado: no hay nada que desbloquear',
  nothingToUnblock:
    'Ninguna YubiKey conectada tiene un PIN de usuario que se pueda desbloquear aquí; el motivo aparece en la lista de ' +
    'arriba',
  lastPinTryAnswer: 'yes',
  lastPinTryLabel: 'Confirmación del último intento de PIN',
  pinEntryAborted: 'Introducción del PIN cancelada por el usuario',
  wrongPin: 'PIN incorrecto',
  pinPrompt: 'PIN de usuario de la YubiKey: ',
  pinLabel: 'PIN',
  touchRequest: 'Toque su YubiKey…',
  touchRequestOf: (index: number, total: number): string => `Toque la YubiKey para firmar (${index} de ${total})`,
  keyChanged: (readerName: string): string =>
    `La YubiKey del lector «${readerName}» no es la seleccionada (ha cambiado el número de serie o la dirección); no se continuará`,
  configKeyReplace:
    'Esta YubiKey ya contiene una clave de configuración, quizá de una configuración en otro ordenador. ¿Reemplazarla (esa configuración ya no se podrá leer)?',
  configStartOver:
    'Esta YubiKey se ha restablecido, así que la configuración de este ordenador ya no se puede leer. ¿Eliminarla y empezar de nuevo con los valores predeterminados?',
};
