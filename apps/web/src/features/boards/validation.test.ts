import { describe, expect, it } from 'vitest';
import { DESCRIPTION_MAX, TITLE_MAX, validateBoard } from './validation';

describe('validateBoard', () => {
  it('asks for a title that is not only spaces', () => {
    expect(validateBoard({ title: '   ', description: '' })).toEqual({
      title: { key: 'titleRequired' },
    });
  });

  it('limits the title to 100 characters, once trimmed', () => {
    expect(TITLE_MAX).toBe(100);
    expect(
      validateBoard({ title: ` ${'a'.repeat(100)} `, description: '' }),
    ).toEqual({});
    expect(validateBoard({ title: 'a'.repeat(101), description: '' })).toEqual({
      title: { key: 'tooLong', values: { max: 100 } },
    });
  });

  it('limits the description to 280 characters', () => {
    expect(DESCRIPTION_MAX).toBe(280);
    expect(validateBoard({ title: 'T', description: 'd'.repeat(280) })).toEqual(
      {},
    );
    expect(validateBoard({ title: 'T', description: 'd'.repeat(281) })).toEqual(
      {
        description: { key: 'tooLong', values: { max: 280 } },
      },
    );
  });

  it('counts the description without its surrounding spaces, as the API', () => {
    expect(
      validateBoard({ title: 'T', description: ` ${'d'.repeat(280)}\n ` }),
    ).toEqual({});
  });
});
