/** The Spanish text of `ykwallet safe fetch`. */
export const ES = {
  usage: 'Uso: ykwallet safe fetch <safeTxHash> [--chain-id <id>]',
  help:
    'Uso: ykwallet safe fetch <safeTxHash> [--chain-id <id>]\n' +
    '\n' +
    'Obtiene una transacción de Safe pendiente del Safe Queue Service, que averigua su cadena, y la muestra como el\n' +
    'JSON de transacción que acepta ykwallet safe sign. No se confía en el servicio: la transacción se valida, y se\n' +
    'rechaza si el hash de sus campos no es el safeTxHash que ha pedido. La transacción no se pide a ningún\n' +
    'otro servicio.\n' +
    '\n' +
    'Primero se piden una YubiKey y su PIN de usuario: los servicios están en su configuración. Si falta un\n' +
    'servicio, se le pide y se guarda ahí: el Queue Service, y el Transaction Service de la cadena, que indica la\n' +
    'versión del Safe (consulte docs/services.md).\n' +
    '\n' +
    'Opciones:\n' +
    '  --chain-id <id>   Rechazar una transacción de otra cadena\n' +
    '  -h, --help        Mostrar esta ayuda',
  oneHash: (usage: string): string => `Se esperaba exactamente un argumento safeTxHash. ${usage}`,
  options: {
    'chain-id': 'Rechazar una transacción de otra cadena',
  },
  summary: 'Obtener una transacción de Safe pendiente como JSON para ykwallet safe sign',
};
