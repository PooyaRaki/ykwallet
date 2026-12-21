/** The Spanish text of running npm. */
export const ES = {
  noGlobalFolder:
    'npm no ha indicado dónde instala los paquetes globales. Compruebe que npm está instalado y funciona, y vuelva a intentarlo.',
  invalidVersion: 'La versión que se va a instalar no es una versión de lanzamiento (major.minor.patch)',
  installFailed: (command: string): string =>
    `npm no ha podido instalar la actualización; su salida aparece más arriba. Para instalarla manualmente, ejecute: ${command}`,
};
