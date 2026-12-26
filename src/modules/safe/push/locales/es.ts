/** The Spanish text of `ykwallet safe push`. */
export const ES = {
  usage: 'Uso: ykwallet safe push <safeTxHash> <firma>',
  help:
    'Uso: ykwallet safe push <safeTxHash> <firma>\n' +
    '\n' +
    'Añade una firma de ykwallet safe sign a una transacción pendiente en el Safe Queue Service, para que aparezca en\n' +
    'Safe{Wallet} como confirmación. El servicio comprueba que la firma es de un propietario del Safe; la dirección\n' +
    'de ese propietario se muestra en stdout.\n' +
    '\n' +
    'Primero se piden una YubiKey y su PIN de usuario: el servicio está en su configuración. La primera vez, se le\n' +
    'pide el Queue Service y se guarda ahí (consulte docs/services.md).\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  twoArguments: (usage: string): string => `Se esperaban un safeTxHash y una firma. ${usage}`,
  added: (owner: string): string => `Firma del propietario ${owner} añadida`,
  summary: 'Añadir una firma a una transacción de Safe pendiente',
};
