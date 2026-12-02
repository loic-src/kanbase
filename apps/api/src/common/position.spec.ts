import { positionAfter } from './position.js';

describe('positionAfter', () => {
  it('starts at 1 in an empty collection', () => {
    expect(positionAfter(null)).toBe(1);
  });

  it('places the item 1 after the last position', () => {
    expect(positionAfter(3)).toBe(4);
  });

  it('works after a fractional position left by a move', () => {
    expect(positionAfter(2.5)).toBe(3.5);
  });
});
