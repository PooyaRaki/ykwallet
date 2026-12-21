/** The French text of running a program. */
export const FR = {
  notStarted: (command: string, reason: string): string =>
    `Impossible de lancer ${command} : ${reason}. Vérifiez qu’il est installé et présent dans votre PATH.`,
};
