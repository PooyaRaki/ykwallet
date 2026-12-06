import { faker } from '@faker-js/faker';

/**
 * Collects every text of a messages catalog, nested groups included. A message with values is called with one random
 * word per parameter, so its fixed text shows up too.
 *
 * @param {unknown} catalog - A `<MODULE>_MESSAGES` object, or one value inside it.
 *
 * @returns {string[]} Each text, in the catalog's order.
 */
export function catalogTexts(catalog: unknown): string[] {
  if (typeof catalog === 'string') {
    return [catalog];
  }
  if (typeof catalog === 'function') {
    const values: string[] = faker.helpers.multiple(() => faker.lorem.word(), { count: catalog.length });
    return catalogTexts(catalog(...values));
  }
  if (typeof catalog === 'object' && catalog !== null) {
    return Object.values(catalog).flatMap(catalogTexts);
  }
  return [];
}
