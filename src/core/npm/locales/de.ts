import type { Messages } from '#src/core/npm/locales/messages.types.ts';

/** The German text of running npm. */
export const DE: Messages = {
  noGlobalFolder:
    'npm hat nicht angegeben, wo es globale Pakete installiert. Prüfen Sie, ob npm installiert ist und funktioniert, ' +
    'und versuchen Sie es dann erneut.',
  invalidVersion: 'Die zu installierende Version ist keine Release-Version (major.minor.patch)',
  installFailed: (command: string): string =>
    `npm konnte das Update nicht installieren; die Ausgabe von npm steht oben. Um es selbst zu installieren, führen Sie aus: ${command}`,
};
