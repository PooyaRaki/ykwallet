import type { PcscPlatform } from '#src/core/pcsc/pcsc.types.ts';

/** The Spanish text of the PC/SC transport. */
export const ES = {
  unsupportedPlatform: (platform: string, arch: string): string =>
    `Las tarjetas inteligentes no son compatibles con ${platform} ${arch}: solo con Linux, macOS y Windows, en x64 o arm64`,
  libraryMissing: (platform: PcscPlatform): string =>
    platform === 'linux'
      ? 'No se ha encontrado la biblioteca PC/SC: instale pcscd (sudo apt install pcscd)'
      : `No se ha encontrado la biblioteca PC/SC: falta ${platform === 'darwin' ? 'el framework PCSC' : 'winscard.dll'} en el sistema`,
  noService:
    'El servicio de tarjetas inteligentes no está en ejecución: en Linux, ejecute sudo systemctl enable --now ' +
    'pcscd.socket; en Windows, inicie el servicio de tarjeta inteligente (Smart Card)',
  securityViolation:
    'Se ha denegado el acceso al servicio de tarjetas inteligentes (en Linux, compruebe las reglas de polkit de pcscd)',
  notConnected: 'Lector de tarjetas no conectado',
  malformedMessage: 'El worker de tarjetas inteligentes ha enviado un mensaje mal formado',
  unexpectedReply: 'El worker de tarjetas inteligentes ha dado una respuesta inesperada',
  failed: (operation: string, code: string): string => `Error en ${operation}: ${code}`,
};
