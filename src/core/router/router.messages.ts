import { DE } from '#src/core/router/locales/de.ts';
import { EN } from '#src/core/router/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/core/router/locales/messages.types.ts';

/** The text of the router, in the locale of the environment. */
export const ROUTER_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
