import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import fr from '../../messages/fr.json';

/** "Namespace.key" → value, for every leaf of a messages file. */
function flatten(messages: object, prefix = ''): Map<string, unknown> {
  const entries = new Map<string, unknown>();
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix + key;
    if (value !== null && typeof value === 'object') {
      for (const entry of flatten(value as object, `${path}.`)) {
        entries.set(...entry);
      }
    } else {
      entries.set(path, value);
    }
  }
  return entries;
}

describe('messages', () => {
  it('has the same keys in French and English', () => {
    expect([...flatten(en).keys()].sort()).toEqual(
      [...flatten(fr).keys()].sort(),
    );
  });

  it.each([
    ['French', fr],
    ['English', en],
  ])('has no empty %s text', (_label, messages) => {
    for (const [key, value] of flatten(messages)) {
      expect(typeof value, key).toBe('string');
      expect((value as string).trim(), key).not.toBe('');
    }
  });
});
