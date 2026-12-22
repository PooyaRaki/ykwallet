/** The Spanish text of the configuration. */
export const ES = {
  configNotJson: (path: string): string => `${path} no es un JSON válido`,
  configContext: 'configuración',
  serviceUrl: 'debe ser una URL https (http sin cifrar solo para localhost)',
  apiKeyInFile: 'la clave de API no debe guardarse en el archivo: elimínela y defina YKWALLET_API_KEY en su lugar',
  apiKeyFormat: 'debe contener solo caracteres ASCII visibles, sin espacios',
  environmentContext: 'variables de entorno',
  modeFormat: 'debe ser offline u online',
  bitcoinNetworkFormat: 'debe ser mainnet o signet',
  chainIdFormat: 'debe ser un identificador de cadena: un número decimal positivo',
  noConfigKeyOnCard:
    'la YubiKey no contiene ninguna clave para esta configuración (puede que se haya restablecido). La configuración ' +
    'no se puede leer: elimine ykwallet/config.json en su carpeta de configuración (~/.config por defecto) y vuelva a ' +
    'configurar los servicios',
  configTampered: 'el archivo de configuración se ha modificado fuera de ykwallet o se ha cifrado con otra clave',
  configNotLatest:
    'el archivo de configuración no es el último que escribió ykwallet: se ha editado, o se ha repuesto una copia ' +
    'anterior. Si otro comando de ykwallet estaba guardando al mismo tiempo, vuelva a ejecutar este',
  configTempLeftover: (path: string): string =>
    `el archivo de configuración no corresponde a la YubiKey, y tampoco el guardado sin terminar en ${path}`,
  configPlain: (path: string): string =>
    `${path} no está cifrado, y ykwallet solo lee una configuración cifrada. Si lo ha escrito usted, ejecute: ` +
    'ykwallet config encrypt. Si ykwallet ya lo había cifrado, alguien ha reemplazado el archivo: compruebe antes ' +
    'todos los ajustes',
  configNotConfirmed: 'Cifrado cancelado: no se han confirmado los ajustes',
  languageInFile: 'el idioma se define en language.json, en la misma carpeta: trasládelo allí',
  configAlreadyEncrypted: 'la configuración ya está cifrada',
  configNotEncrypted: 'no hay ninguna configuración cifrada',
  configEncryptAborted: 'Cifrado cancelado: se ha conservado la clave que ya estaba en la YubiKey',
  apiKeyContext: 'clave de API',
  envelopeField: (field: string): string => `${field} no es un base64 válido del tamaño esperado`,
  signerNotConfigCard: (serial: string): string =>
    `Esta YubiKey no contiene la clave de la configuración: firme con la YubiKey ${serial}, o ejecute antes ykwallet config decrypt`,
};
