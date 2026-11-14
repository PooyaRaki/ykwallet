/** Keys seen so far in an open JSON object, and whether the next string is a key. */
interface ObjectFrame {
  readonly keys: Set<string>;
  expectKey: boolean;
}

/** An open container while scanning: an object, or `undefined` for an array. */
type Frame = ObjectFrame | undefined;

/**
 * Finds the end of the string literal starting at `start` (a `"`), skipping escaped characters.
 *
 * @param text - JSON text.
 * @param start - Index of the opening quote.
 * @returns The index just past the closing quote.
 */
function endOfString(text: string, start: number): number {
  let index = start + 1;
  while (index < text.length && text[index] !== '"') {
    index += text[index] === '\\' ? 2 : 1;
  }
  return index + 1;
}

/**
 * Tracks the containers opened and closed by one structural character; any other character is ignored.
 *
 * @param frames - Open containers, innermost last.
 * @param character - The character.
 */
function trackStructure(frames: Frame[], character: string | undefined): void {
  switch (character) {
    case '{':
      frames.push({ keys: new Set(), expectKey: true });
      break;
    case '[':
      frames.push(undefined);
      break;
    case '}':
    case ']':
      frames.pop();
      break;
    case ',': {
      const frame = frames.at(-1);
      if (frame !== undefined) {
        frame.expectKey = true;
      }
      break;
    }
    default:
      break;
  }
}

/**
 * Records a string literal as a key of the innermost object when a key is expected there (values are ignored).
 *
 * @param frame - The innermost open container.
 * @param literal - The string literal, quotes included.
 * @returns The decoded key if that object already has it, otherwise undefined.
 */
function recordKey(frame: Frame, literal: string): string | undefined {
  if (frame?.expectKey !== true) {
    return undefined;
  }
  const key = JSON.parse(literal) as string;
  if (frame.keys.has(key)) {
    return key;
  }
  frame.keys.add(key);
  frame.expectKey = false;
  return undefined;
}

/**
 * Finds the first key that occurs twice in the same JSON object, at any depth. `JSON.parse` silently keeps the last
 * occurrence, so a file could show one value to a reviewer's tool and another to this one. Keys are compared after
 * decoding their escapes (`"to"` is `"to"`).
 *
 * @param text - Text that `JSON.parse` has already accepted (the scan relies on it being valid JSON).
 * @returns The decoded duplicate key, or undefined if every object has distinct keys.
 */
export function findDuplicateKey(text: string): string | undefined {
  const frames: Frame[] = [];
  let index = 0;
  while (index < text.length) {
    if (text[index] === '"') {
      const end = endOfString(text, index);
      const duplicate = recordKey(frames.at(-1), text.slice(index, end));
      if (duplicate !== undefined) {
        return duplicate;
      }
      index = end;
    } else {
      trackStructure(frames, text[index]);
      index += 1;
    }
  }
  return undefined;
}
