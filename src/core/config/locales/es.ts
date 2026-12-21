/** The Spanish text of the configuration. */
export const ES = {
  configNotJson: (path: string): string => `${path} no es un JSON válido`,
  configContext: 'configuración',
  serviceUrl: 'debe ser una URL https (http sin cifrar solo para localhost)',
  apiKeyInFile: 'la clave de API no debe guardarse en el archivo: elimínela y defina YKWALLET_API_KEY en su lugar',
  apiKeyFormat: 'debe contener solo caracteres ASCII visibles, sin espacios',
  environmentContext: 'variables de entorno',
  languageFormat: (languages: string): string => `debe ser uno de estos idiomas: ${languages}`,
  modeFormat: 'debe ser offline u online',
  bitcoinNetworkFormat: 'debe ser mainnet o signet',
  chainIdFormat: 'debe ser un identificador de cadena: un número decimal positivo',
};
