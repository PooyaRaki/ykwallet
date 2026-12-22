/** The Spanish text of HTTP requests. */
export const ES = {
  unreachable: (url: string, reason: string): string => `No se ha podido conectar con ${url}: ${reason}`,
  responseTooLarge: (url: string): string => `${url} ha enviado una respuesta de más de 2 MiB`,
};
