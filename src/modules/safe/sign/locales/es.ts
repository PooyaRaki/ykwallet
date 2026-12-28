/** The Spanish text of `ykwallet safe sign`. */
export const ES = {
  usage: "Uso: ykwallet safe sign ['<json-tx-safe>' | <safeTxHash> --chain-id <id>] [opciones]",
  help:
    "Uso: ykwallet safe sign ['<json-tx-safe>' | <safeTxHash> --chain-id <id>] [opciones]\n" +
    '\n' +
    'Muestra una transacción de Safe, le pide que la confirme y firma su hash con la clave OpenPGP de una YubiKey.\n' +
    'El PIN de usuario se pide al principio y otra vez cuando confirma.\n' +
    '\n' +
    'Formas de indicar la transacción:\n' +
    "  '<json-tx-safe>'               El JSON de la transacción (consulte docs/transaction-json.md). Funciona sin\n" +
    '                                 conexión.\n' +
    '  <safeTxHash> --chain-id <id>   Obtener la transacción pendiente del Transaction Service;\n' +
    '                                 se rechaza si su hash no es ese safeTxHash.\n' +
    '  nada                           Elegir: obtenerla mediante su safeTxHash, introducir sus campos uno por uno\n' +
    '                                 o rellenar un formulario que se recorre con las teclas de flecha.\n' +
    '\n' +
    'Si el Queue Service, cuando está configurado, ya tiene su firma, se muestra esa misma.\n' +
    'Después de mostrar la firma, ofrece añadirla al Safe Queue Service o terminar ahí. Consulte\n' +
    'docs/services.md.\n' +
    '\n' +
    'Opciones:\n' +
    '  --chain-id <id>           La cadena del Safe (solo con un safeTxHash)\n' +
    '  --signer 0x<dirección>    Firmar solo con la YubiKey cuya clave tiene esta dirección\n' +
    '  --i-accept-old-firmware   Firmar incluso con un firmware cuya clave se puede extraer (EUCLEAK)\n' +
    '  -h, --help                Mostrar esta ayuda',
  oneTransaction: (usage: string): string =>
    `Se esperaba como máximo un argumento: el JSON de la transacción o un safeTxHash. ${usage}`,
  noChainId: (usage: string): string => `Un safeTxHash necesita --chain-id. ${usage}`,
  chainIdWithJson: (usage: string): string => `--chain-id solo se usa con un safeTxHash. ${usage}`,
  pushQuestion: '¿Enviar la firma al Safe Queue Service? Si responde no, se termina aquí',
  pushed: (owner: string): string => `Firma del propietario ${owner} añadida al Queue Service`,
  pushFailed: (reason: string, retry: string): string =>
    `No se ha podido añadir la firma al Queue Service: ${reason}. Vuelva a intentarlo con: ${retry}`,
  notPushed: (retry: string): string => `No se ha enviado. Envíela más tarde con: ${retry}`,
  pushCommand: (safeTxHash: string, signature: string): string => `ykwallet safe push ${safeTxHash} ${signature}`,
  reuseCheck: 'Buscando en el Queue Service una firma que ya haya dado...',
  reuseNotFound:
    'El Queue Service no tiene ninguna firma suya para esta transacción, así que al firmar se creará una nueva.',
  reused: 'Ya firmó esta transacción: esta es la misma firma, obtenida del Queue Service. No hay nada que enviar.',
  reuseUnknown: (reason: string): string =>
    `Si ya firmó esta transacción, una firma nueva será distinta. No se ha podido comprobar: ${reason}`,
  reuseNoService: 'No se ha comprobado si ya firmó esta transacción: no hay ningún Queue Service configurado.',
  confirmPrompt: 'Escriba "sign" para firmar esta transacción con la YubiKey (cualquier otra respuesta cancela): ',
  confirmAnswer: 'sign',
  confirmLabel: 'Confirmación',
  signingAborted: 'Firma cancelada por el usuario',
  options: {
    signer: 'Firmar solo con la YubiKey cuya clave tiene esta dirección',
    'chain-id': 'La cadena del Safe (solo con un safeTxHash)',
    'i-accept-old-firmware': 'Firmar incluso con un firmware cuya clave se puede extraer (EUCLEAK)',
  },
  summary: 'Firmar una transacción de Safe con una YubiKey',
};
