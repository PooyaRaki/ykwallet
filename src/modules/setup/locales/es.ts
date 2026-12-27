import { PASSPHRASE_MAX_LENGTH } from '#src/modules/setup/setup.constants.ts';
import {
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
  DEFAULT_USER_PIN,
  DEFAULT_ADMIN_PIN,
} from '#src/core/openpgp/openpgp.constants.ts';

/** The Spanish text of `ykwallet setup`. */
export const ES = {
  usage: 'Uso: ykwallet setup',
  help:
    'Uso: ykwallet setup\n' +
    '\n' +
    'Configura una YubiKey para firmar: crea sus claves de Ethereum y Bitcoin (a partir de una frase semilla nueva en\n' +
    'este equipo, o en la propia YubiKey) o las restaura a partir de su frase semilla, establece los PIN y la política\n' +
    'de firma, y muestra ambas direcciones. Escribe en la tarjeta, y reemplaza las claves que ya haya (en la ranura de\n' +
    'firma o en la de autenticación, incluida una clave SSH o GPG) solo después de que escriba overwrite.\n' +
    '\n' +
    'Nunca usa la red.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  stderrRedirected:
    'ykwallet setup debe escribir en un terminal, pero su stderr está redirigido a un archivo o una tubería, donde ' +
    'acabaría la frase semilla; vuelva a ejecutarlo sin redirigir stderr',
  keyChanged: (readerName: string): string =>
    `La YubiKey del lector «${readerName}» no es la seleccionada (ha cambiado el número de serie); no se configurará`,
  aborted: 'Configuración cancelada por el usuario',
  answerLabel: 'Respuesta',
  confirmationLabel: 'Confirmación',
  writeStep: {
    verifyAdminPin: {
      name: 'comprobación del PIN de administrador',
      progress: 'Comprobando el PIN de administrador…',
    },
    kdf: { name: 'hash del PIN (KDF)', progress: 'Activando el hash del PIN (KDF)…' },
    userPin: { name: 'nuevo PIN de usuario', progress: 'Estableciendo el nuevo PIN de usuario…' },
    adminPin: { name: 'nuevo PIN de administrador', progress: 'Estableciendo el nuevo PIN de administrador…' },
    verifyNewAdminPin: {
      name: 'comprobación del nuevo PIN de administrador',
      progress: 'Comprobando el nuevo PIN de administrador…',
    },
    attributes: { name: 'atributos de las claves', progress: 'Escribiendo los atributos de las claves…' },
    keyImport: { name: 'importación de la clave', progress: 'Importando la clave…' },
    keyGeneration: { name: 'generación de la clave', progress: 'Generando la clave en la YubiKey…' },
    fingerprint: { name: 'huella digital', progress: 'Escribiendo la huella digital de la clave…' },
    generationTime: { name: 'fecha de generación', progress: 'Escribiendo la fecha de generación de la clave…' },
    authFingerprint: {
      name: 'huella digital de la clave de Bitcoin',
      progress: 'Escribiendo la huella digital de la clave de Bitcoin…',
    },
    authGenerationTime: {
      name: 'fecha de generación de la clave de Bitcoin',
      progress: 'Escribiendo la fecha de generación de la clave de Bitcoin…',
    },
    touch: { name: 'política de toque', progress: 'Estableciendo la política de toque en fixed…' },
    authTouch: {
      name: 'política de toque de la clave de Bitcoin',
      progress: 'Estableciendo la política de toque de la clave de Bitcoin en fixed…',
    },
    resettingCode: {
      name: 'código de restablecimiento',
      progress: 'Sustituyendo el código de restablecimiento por uno desconocido…',
    },
    pinOnce: { name: 'PIN para una sola firma', progress: 'Haciendo que el PIN sea válido para una sola firma…' },
  },
  stoppedAt: (step: string, reason: string, pins: string): string =>
    `La configuración se ha detenido en el paso «${step}»: ${reason}. ${pins}`,
  notWritten: (step: string, reason: string): string => `No se ha escrito «${step}»: ${reason}`,
  pinsUnchanged: 'Los PIN de la tarjeta no han cambiado y no se ha escrito ninguna clave.',
  pinsFactory: `Los PIN son ahora los de fábrica (usuario ${DEFAULT_USER_PIN}, administrador ${DEFAULT_ADMIN_PIN}) y no se ha escrito ninguna clave.`,
  pinsChanged: (user: string, admin: string): string =>
    `PIN de usuario: ${user}; PIN de administrador: ${admin}; no se ha escrito ninguna clave.`,
  pinsUncertain: (failed: string, worked: string): string =>
    `La tarjeta no ha confirmado este paso. Si no se ha realizado: ${failed} Si se ha realizado: ${worked}`,
  oldResettingCode: 'Es posible que el código de restablecimiento anterior siga funcionando.',
  pinState: {
    user: { unchanged: 'sin cambios', factory: `el de fábrica, ${DEFAULT_USER_PIN}`, new: 'el nuevo' },
    admin: { unchanged: 'sin cambios', factory: `el de fábrica, ${DEFAULT_ADMIN_PIN}`, new: 'el nuevo' },
  },
  keyAbandoned: {
    seed: 'No se ha escrito ninguna clave. Destruya la frase semilla que ha anotado; no está en ninguna tarjeta.',
    restore:
      'No se ha escrito ninguna clave. Conserve su frase semilla: sigue siendo la copia de seguridad de esta clave.',
    card:
      'La generación de la clave no ha terminado. Es posible que la tarjeta no contenga ninguna clave, o que contenga ' +
      'una clave nueva que no ha podido comunicar; no la use hasta que se haya vuelto a ejecutar setup.',
  },
  keyPartlyWritten: {
    seed:
      'No se ha podido escribir la clave de Bitcoin, pero es posible que la nueva clave de Ethereum ya esté en la ' +
      'tarjeta. Conserve la frase semilla que ha anotado y vuelva a ejecutar setup (opción 3) antes de usar esta ' +
      'tarjeta.',
    restore:
      'No se ha podido escribir la clave de Bitcoin, pero es posible que la clave de Ethereum ya esté en la tarjeta. ' +
      'Conserve su frase semilla y vuelva a ejecutar setup (opción 3) antes de usar esta tarjeta.',
  },
  keyMismatch: {
    seed:
      'La clave de la tarjeta no coincide con la clave generada. Destruya la frase semilla que ha anotado y no use ' +
      'esta tarjeta hasta que se haya vuelto a ejecutar setup.',
    restore:
      'La clave de la tarjeta no coincide con la clave restaurada. Conserve su frase semilla y no use esta tarjeta ' +
      'hasta que se haya vuelto a ejecutar setup.',
    card:
      'La clave de la tarjeta no coincide con la que generó la propia tarjeta. No use esta tarjeta hasta que se haya ' +
      'vuelto a ejecutar setup.',
  },
  overwriteAnswer: 'overwrite',
  overwritePrompt: 'Escriba "overwrite" para destruir estas claves y continuar (cualquier otra respuesta cancela): ',
  overwriteTitle: 'Setup destruirá las claves de esta tarjeta',
  overwriteListHead: 'Ahora en la tarjeta:',
  overwriteItem: {
    ethereum: [
      'Clave de Ethereum: las cuentas que dependen de ella',
      'se pierden en todas las cadenas EVM si no conserva su',
      'frase semilla.',
    ],
    bitcoin: ['Clave de Bitcoin: sus fondos se pierden si no conserva', 'su frase semilla.'],
    otherAuthentication: ['Otra clave en la ranura de autenticación,', 'como una clave SSH o GPG.'],
  },
  cannotBeUndone: 'Esto no se puede deshacer.',
  seedDoneAnswer: 'done',
  seedDonePrompt: 'Escriba "done" cuando las 24 palabras estén en papel: ',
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
  entriesDiffer: 'Las dos entradas no coinciden',
  seedEntryTitle: 'Su frase semilla',
  seedEntryExplanation: 'Escriba las 24 palabras en orden, una cada vez que se le pida. Cada letra aparece como *.\n',
  seedWordPrompt: (position: number, count: number): string => `Palabra ${position} de ${count}: `,
  seedWordLabel: 'Palabra',
  invalidSeedPhrase:
    'Estas 24 palabras no son una frase semilla válida. Compruebe el papel y vuelva a ejecutar setup; no se ha escrito ' +
    'nada.',
  seedWordUnknown: 'Esa palabra es incorrecta',
  passphraseTitle: 'Frase de contraseña',
  passphraseExplanation: {
    seed:
      'La frase de contraseña es obligatoria. Nunca se guarda, ni siquiera en la tarjeta: gracias a ella, las 24 palabras por sí solas no sirven de nada, y si la olvida, la copia de seguridad no vale nada.\n' +
      'Guárdela separada del papel con las palabras.\n',
    restore:
      'Escriba la frase de contraseña que usó cuando se creó esta clave. Una frase de contraseña distinta da una dirección distinta.\n' +
      'No se muestra nada de lo que escriba aquí.\n',
  },
  passphraseRequest: {
    prompt: 'Frase de contraseña: ',
    repeatPrompt: 'Repita la frase de contraseña: ',
    label: 'Frase de contraseña',
  },
  passphraseLength: `La frase de contraseña debe tener entre 1 y ${PASSPHRASE_MAX_LENGTH} bytes`,
  seedTitle: 'Frase de recuperación (24 palabras)',
  seedNote:
    'Anote estas 24 palabras en papel, en orden. No las escriba nunca en un equipo informático ni las fotografíe.\n' +
    'Son la única copia de seguridad de las claves: restauran tanto la billetera de Ethereum como la de Bitcoin. La ' +
    'pantalla se borra en cuanto confirme.\n',
  seedGridMismatch: 'La cuadrícula de la frase semilla no se ajusta a las palabras',
  settingsTitle: 'Ajustes de la tarjeta (no se escribe nada hasta el final)',
  writeTitle: 'Escribiendo en la YubiKey',
  pinOnceWillBeOn: 'PIN válido para una sola firma: se activará, de modo que cada firma pedirá el PIN',
  pinOnceAlreadyOn: 'PIN válido para una sola firma: ya está activado',
  kdfWillBeOn: 'Hash del PIN (KDF): se activará',
  kdfAlreadyOn: 'Hash del PIN (KDF): ya está activado',
  touchWillBeFixed:
    'Toque para cada firma: se establecerá en fixed (no se puede volver a desactivar sin eliminar la clave)',
  pinsWillBeSet:
    'PIN de administrador y PIN de usuario: tendrá que volver a establecer ambos; no se aceptan los de fábrica',
  resettingCodeWillBeReplaced:
    'Código de restablecimiento: el de la tarjeta se sustituirá por uno aleatorio que nadie conoce; después, solo ' +
    'el PIN de administrador podrá desbloquear el PIN de usuario',
  keyOriginTitle: '¿Dónde se debe crear la clave?',
  keyOriginOptions:
    '  1) En este equipo: usted anota 24 palabras y puede restaurar la clave si pierde la YubiKey.\n' +
    '  2) En la YubiKey: la clave nunca sale de la tarjeta. No se puede hacer una copia de seguridad; si pierde la ' +
    'YubiKey, sus claves se pierden.\n' +
    '  3) Restaurar a partir de su frase semilla: recuperar una clave creada con la opción 1, a partir de sus 24 palabras y su frase de contraseña.\n',
  keyOriginPrompt: 'Elija 1, 2 o 3: ',
  noBackupQuestion: '¿Generar la clave en la YubiKey? No se puede hacer una copia de seguridad de ella.',
  addressTitle: 'Su dirección de Ethereum',
  bitcoinAddressTitle: 'Su dirección de Bitcoin',
  addressNote: {
    seed: 'Su clave de Ethereum es multicadena: su dirección de Ethereum es la misma en todas las cadenas compatibles con EVM.',
    card: 'Su clave de Ethereum es multicadena: su dirección de Ethereum es la misma en todas las cadenas compatibles con EVM.',
    restore:
      'Compruebe que su dirección de Ethereum, la misma en todas las cadenas compatibles con EVM, es la que ya tenía. Si no ' +
      'lo es, alguna palabra o la frase de contraseña es distinta: no use esta tarjeta.',
  },
  stoppedAfterKey: (step: string, advice: string): string =>
    `La clave está en la tarjeta, pero la configuración se ha detenido en el paso «${step}»; ${advice}`,
  settingNotOn: (setting: string): string =>
    `Es posible que las claves estén en la tarjeta, pero no se ha podido activar «${setting}»; no use esta tarjeta. ` +
    'Conserve su frase semilla, si tiene una, y vuelva a ejecutar setup',
  failedStepAdvice: {
    fingerprint:
      'es posible que gpg y ykman muestren la ranura vacía o con la huella digital anterior, aunque ykwallet ' +
      'puede usar la clave; vuelva a ejecutar setup solo si acepta una clave y una dirección nuevas',
    generationTime: 'esto es puramente estético',
    authFingerprint:
      'es posible que gpg y ykman muestren la ranura de autenticación vacía o con la huella digital anterior, aunque ' +
      'ykwallet btc puede usar la clave; vuelva a ejecutar setup solo si acepta claves y direcciones nuevas',
    authGenerationTime: 'esto es puramente estético',
  },
  wipeWarningTitle: {
    lastTry: 'Último intento del PIN de administrador: un PIN incorrecto borra esta tarjeta',
    blocked: 'PIN de administrador bloqueado: hay que borrar la tarjeta para volver a usarla',
  },
  wipeWarningListHead: 'Borrar la tarjeta:',
  wipeWarningItem: {
    ethereumKey: ['elimina la clave de Ethereum de la ranura de firma'],
    bitcoinKey: ['elimina la clave de Bitcoin de la ranura de autenticación'],
    remainingKeys: ['elimina todas las demás claves OpenPGP'],
    otherKeys: ['elimina todas las demás claves OpenPGP (cifrado y', 'autenticación)'],
    allKeys: ['elimina todas las claves OpenPGP (firma, cifrado y', 'autenticación)'],
    configKey: ['elimina su configuración cifrada: la clave de la tarjeta y', 'el archivo de este ordenador'],
    pins: ['restablece ambos PIN a los valores de fábrica'],
  },
  wipeQuestion: '¿Borrar la tarjeta ahora?',
  wrongAdminPin: 'PIN de administrador incorrecto',
  adminTriesLabel: 'Intentos restantes del PIN de administrador',
  resetProgress: 'Borrando la aplicación OpenPGP de la YubiKey…',
  cardReset:
    'La YubiKey se ha restablecido: todas las claves OpenPGP que contenía han desaparecido y ambos PIN son los de ' +
    `fábrica (usuario ${DEFAULT_USER_PIN}, administrador ${DEFAULT_ADMIN_PIN}). Vuelva a ejecutar ykwallet setup para configurarla.`,
  configDeleted:
    'Su configuración anterior ya no se podía leer y se ha eliminado, junto con la clave de API que pudiera contener. Se usan los valores predeterminados hasta que vuelva a configurar sus servicios y la clave de API.',
  configNotDeleted: (reason: string): string =>
    `Su configuración anterior ya no se puede leer y no se ha podido eliminar. Elimínela antes de usar esta YubiKey: ${reason}`,
  resetRefused: 'El PIN de administrador no está bloqueado; no se restablecerá la tarjeta',
  resetStopped:
    'El restablecimiento de la tarjeta se ha detenido antes de eliminar nada: la tarjeta no ha bloqueado su PIN de ' +
    'usuario como se esperaba. Vuelva a ejecutar ykwallet setup para reintentarlo, o borre la tarjeta con ykman openpgp ' +
    'reset',
  resetStoppedBecause: (stopped: string, reason: string): string => `${stopped} (${reason})`,
  resetUnfinished:
    'El restablecimiento de la tarjeta no ha terminado; compruebe la tarjeta con ykman openpgp info antes de usarla',
  summary: 'Configurar una YubiKey para firmar (escribe en la tarjeta)',
  mainnetAddress: 'Esta dirección de Bitcoin es de mainnet. Para otra red, ejecute ykwallet address.',
};
