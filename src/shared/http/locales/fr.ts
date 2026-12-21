/** The French text of HTTP requests. */
export const FR = {
  unreachable: (url: string, reason: string): string => `Impossible de joindre ${url} : ${reason}`,
  responseTooLarge: (url: string): string => `${url} a envoyé une réponse de plus de 2 Mio`,
};
