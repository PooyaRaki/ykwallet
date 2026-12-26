/** The Spanish text of `ykwallet safe fetch`. */
export const ES = {
  usage: 'Uso: ykwallet safe fetch <safeTxHash> --chain-id <id>',
  help:
    'Uso: ykwallet safe fetch <safeTxHash> --chain-id <id>\n' +
    '\n' +
    'Obtiene una transacción de Safe pendiente del Safe Transaction Service de la cadena y la muestra como el JSON de\n' +
    'transacción que acepta ykwallet safe sign. No se confía en el servicio: la transacción se valida, y se rechaza\n' +
    'si el hash de sus campos no es el safeTxHash que ha pedido.\n' +
    '\n' +
    'Primero se piden una YubiKey y su PIN de usuario: los servicios están en su configuración. La primera vez que se\n' +
    'usa una cadena, se le pide su Transaction Service y se guarda ahí (consulte docs/services.md).\n' +
    '\n' +
    'Opciones:\n' +
    '  --chain-id <id>   La cadena del Safe, p. ej. 1 para Ethereum\n' +
    '  -h, --help        Mostrar esta ayuda',
  oneHash: (usage: string): string => `Se esperaba exactamente un argumento safeTxHash. ${usage}`,
  noChainId: (usage: string): string => `--chain-id es obligatorio. ${usage}`,
  options: {
    'chain-id': 'La cadena del Safe, p. ej. 1 para Ethereum',
  },
  summary: 'Obtener una transacción de Safe pendiente como JSON para ykwallet safe sign',
};
