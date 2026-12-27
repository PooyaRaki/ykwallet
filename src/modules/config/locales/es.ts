/** The Spanish text of `ykwallet config`. */
export const ES = {
  summary: 'Guardar la clave de API o desbloquear el PIN de usuario',
  apiKeySummary: 'Guardar la clave de API de Safe en la configuración cifrada',
  apiKeyHelp:
    'Uso: ykwallet config api-key\n' +
    '\n' +
    'Pide la clave de API de Safe, sin mostrarla, y la guarda en la configuración cifrada de una YubiKey, cuyo PIN de\n' +
    'usuario se pide primero. YKWALLET_API_KEY, si está definida, sigue teniendo prioridad sobre la clave guardada.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  unblockPinSummary: 'Desbloquear el PIN de usuario con el PIN de administrador',
  unblockPinHelp:
    'Uso: ykwallet config unblock-pin\n' +
    '\n' +
    'Establece un nuevo PIN de usuario en una YubiKey cuyo PIN de usuario está bloqueado tras demasiados PIN\n' +
    'incorrectos. Pide primero el PIN de administrador y después, dos veces, el nuevo PIN de usuario. Las claves y la\n' +
    'configuración cifrada no cambian.\n' +
    'Si el PIN de administrador también está bloqueado, la YubiKey ya solo se puede borrar: ejecute ykwallet setup.\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  usage: (path: string): string => `Uso: ykwallet ${path}`,
  noArguments: (usage: string): string => `No se esperaba ningún argumento. ${usage}`,
  apiKeyPrompt: 'Clave de API de Safe: ',
  apiKeyLabel: 'Clave de API',
  apiKeySaved: 'La clave de API está guardada en la configuración cifrada.',
  pinUnblocked: 'El PIN de usuario está desbloqueado. Use el nuevo PIN a partir de ahora.',
};
