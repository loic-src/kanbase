import { RequestLimit } from './request-limit.js';

describe('RequestLimit', () => {
  let now: number;
  let limit: RequestLimit;

  beforeEach(() => {
    now = 1_000_000;
    limit = new RequestLimit(2, 60_000, () => now);
  });

  it('refuses past the limit, saying how long to wait', () => {
    expect(limit.take('a')).toBeNull();
    now += 10_000;
    expect(limit.take('a')).toBeNull();
    expect(limit.take('a')).toBe(50);
  });

  it('keeps each key apart', () => {
    limit.take('a');
    limit.take('a');
    expect(limit.take('b')).toBeNull();
  });

  it('forgets a request given back, no more than were counted', () => {
    limit.take('a');
    limit.giveBack('a');
    limit.giveBack('a');
    limit.take('a');
    limit.take('a');
    expect(limit.take('a')).toBe(60);
  });

  it('starts over once the window is past, refusals not extending it', () => {
    limit.take('a');
    limit.take('a');
    now += 59_000;
    expect(limit.take('a')).toBe(1);
    now += 1_000;
    expect(limit.take('a')).toBeNull();
  });
});
