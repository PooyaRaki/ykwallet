/** The Spanish text of `ykwallet config`. */
export const ES = {
  summary: 'Cifrar o descifrar la configuración, o guardar en ella la clave de API',
  encryptSummary: 'Cifrar la configuración con una clave nueva guardada en su YubiKey',
  encryptHelp:
    'Uso: ykwallet config encrypt\n' +
    '\n' +
    'Cifra ~/.config/ykwallet/config.json con una clave aleatoria nueva, que se guarda en la YubiKey que elija junto\n' +
    'con un hash del archivo. ykwallet solo lee una configuración cifrada: con este comando se incorpora una escrita a\n' +
    'mano. Muestra los ajustes y pregunta antes de cifrarlos. Después, el archivo no se puede leer sin esa tarjeta y su\n' +
    'PIN de usuario, y se rechaza cualquier cambio en él o una copia anterior repuesta. Cada guardado escribe una clave\n' +
    'nueva.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  decryptSummary: 'Volver a escribir la configuración como JSON sin cifrar y borrar su clave de la YubiKey',
  decryptHelp:
    'Uso: ykwallet config decrypt\n' +
    '\n' +
    'Comprueba y descifra ~/.config/ykwallet/config.json con la clave de su YubiKey, lo vuelve a escribir como JSON sin\n' +
    'cifrar y borra la clave de la tarjeta. Úselo para editar los ajustes a mano o pasarlos a otra YubiKey: ykwallet\n' +
    'rechaza el archivo sin cifrar hasta que ejecute ykwallet config encrypt. Una clave de API guardada no se escribe\n' +
    'en el archivo sin cifrar: vuelva a definir YKWALLET_API_KEY.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  apiKeySummary: 'Guardar la clave de API de Safe en la configuración cifrada',
  apiKeyHelp:
    'Uso: ykwallet config api-key\n' +
    '\n' +
    'Pide la clave de API de Safe, sin mostrarla, y la guarda en la configuración cifrada. YKWALLET_API_KEY, si está\n' +
    'definida, sigue teniendo prioridad sobre la clave guardada.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  usage: (path: string): string => `Uso: ykwallet ${path}`,
  noArguments: (usage: string): string => `No se esperaba ningún argumento. ${usage}`,
  encrypted: (serial: string): string => `La configuración está cifrada con la clave de la YubiKey ${serial}.`,
  decrypted:
    'La configuración vuelve a ser JSON sin cifrar. ykwallet la rechaza hasta que ejecute: ykwallet config encrypt',
  droppedApiKey:
    'La clave de API guardada no se ha escrito en el archivo sin cifrar: vuelva a definirla en YKWALLET_API_KEY.',
  apiKeyPrompt: 'Clave de API de Safe: ',
  apiKeyLabel: 'Clave de API',
  apiKeySaved: 'La clave de API está guardada en la configuración cifrada.',
};
