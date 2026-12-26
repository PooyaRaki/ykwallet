/** The Spanish text of `ykwallet config`. */
export const ES = {
  summary: 'Guardar la clave de API en la configuración cifrada',
  apiKeySummary: 'Guardar la clave de API de Safe en la configuración cifrada',
  apiKeyHelp:
    'Uso: ykwallet config api-key\n' +
    '\n' +
    'Pide la clave de API de Safe, sin mostrarla, y la guarda en la configuración cifrada de una YubiKey, cuyo PIN de\n' +
    'usuario se pide primero. YKWALLET_API_KEY, si está definida, sigue teniendo prioridad sobre la clave guardada.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  usage: (path: string): string => `Uso: ykwallet ${path}`,
  noArguments: (usage: string): string => `No se esperaba ningún argumento. ${usage}`,
  apiKeyPrompt: 'Clave de API de Safe: ',
  apiKeyLabel: 'Clave de API',
  apiKeySaved: 'La clave de API está guardada en la configuración cifrada.',
};
