/** The Spanish text of `ykwallet mode`. */
export const ES = {
  usage: 'Uso: ykwallet mode [offline | online]',
  help:
    'Uso: ykwallet mode [offline | online]\n' +
    '\n' +
    'Muestra o cambia si ykwallet puede contactar con los servicios de Safe. Sin argumento, muestra el modo.\n' +
    '\n' +
    '  offline   Sin conexión, el modo por defecto. No se envía nada por la red: firme el JSON de la transacción\n' +
    '            que haya creado y traslade la firma por su cuenta. Se rechazan ykwallet safe fetch, ykwallet safe\n' +
    '            push y la firma mediante safeTxHash.\n' +
    '  online    En línea. ykwallet safe fetch, ykwallet safe push y ykwallet safe sign <safeTxHash> usan los\n' +
    '            servicios de Safe. Si un servicio aún no está configurado, se le pide la primera vez que un\n' +
    '            comando lo necesita. Se rechaza ykwallet setup: solo se ejecuta sin conexión.\n' +
    '\n' +
    'El modo se guarda en ~/.config/ykwallet/config.json (consulte docs/services.md).\n' +
    '\n' +
    'Opciones:\n' +
    '  -h, --help   Mostrar esta ayuda',
  oneMode: (usage: string): string => `Se esperaba como máximo un modo. ${usage}`,
  offline: 'ykwallet está sin conexión: nunca contacta con los servicios de Safe. Cambie con: ykwallet mode online',
  online: 'ykwallet está en línea: puede contactar con los servicios de Safe. Cambie con: ykwallet mode offline',
  saved: (path: string): string => `Guardado en ${path}`,
  summary: 'Mostrar el modo o cambiar entre sin conexión y en línea',
};
