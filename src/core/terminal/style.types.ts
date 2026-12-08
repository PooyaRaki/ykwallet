/** What a piece of text means on screen; each role has one colour (see `STYLE_FORMAT`). */
export type StyleRole = 'heading' | 'success' | 'warning' | 'danger' | 'prompt' | 'muted' | 'value';

/** Colours text by its role; returns the text unchanged when colour is off. */
export type Paint = (text: string, role: StyleRole) => string;

/** How a box is drawn. */
export interface BoxOptions {
  /** Shown in the top border; may hold an emoji. */
  readonly title?: string;
  /** Colour of the border and the title. */
  readonly role: StyleRole;
}
