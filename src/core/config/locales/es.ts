/** The Spanish text of the configuration. */
export const ES = {
  configNotJson: (path: string): string => `${path} no es un JSON válido`,
  configContext: 'configuración',
  serviceUrl: 'debe ser una URL https (http sin cifrar solo para localhost)',
  apiKeyFormat: 'debe contener solo caracteres ASCII visibles, sin espacios',
  environmentContext: 'variables de entorno',
  bitcoinNetworkFormat: 'debe ser mainnet o signet',
  chainIdFormat: 'debe ser un identificador de cadena: un número decimal positivo',
  noConfigKeyOnCard: (path: string): string =>
    'la YubiKey no contiene ninguna clave para esta configuración (puede que se haya restablecido). La ' +
    `configuración no se puede leer: elimine ${path} y vuelva a configurar los servicios o, tras un restablecimiento, ejecute ykwallet config api-key para empezar de nuevo`,
  configTampered: 'el archivo de configuración se ha modificado fuera de ykwallet o se ha cifrado con otra clave',
  configNotLatest: (path: string): string =>
    `${path} no es la última configuración que guardó esta YubiKey: se ha editado, se ha repuesto una copia ` +
    'anterior, o la YubiKey ha guardado otra en otro ordenador. Ponga ahí la copia más reciente, o elimine el' +
    ' archivo y vuelva a configurar los servicios',
  configTempLeftover: (path: string): string =>
    `el archivo de configuración no corresponde a la YubiKey, y tampoco el guardado sin terminar en ${path}`,
  configPlain: (path: string): string =>
    `${path} no está cifrado, y ykwallet solo lee una configuración que haya escrito él mismo. Si usted no ha puesto ahí ` +
    'este archivo, alguien ha reemplazado el suyo. Elimínelo y vuelva a configurar los servicios',
  configEncryptAborted: 'Cifrado cancelado: se ha conservado la clave que ya estaba en la YubiKey',
  apiKeyContext: 'clave de API',
  envelopeField: (field: string): string => `${field} no es un base64 válido del tamaño esperado`,
};
