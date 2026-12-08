import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { describeError } from './api-errors';

describe('describeError', () => {
  it('describes a network failure', () => {
    expect(describeError(new TypeError('Failed to fetch'))).toEqual({
      key: 'Errors.network',
    });
  });

  it('describes a server error', () => {
    expect(describeError(new ApiError(500, undefined))).toEqual({
      key: 'Errors.server',
    });
    expect(describeError(new ApiError(502, undefined))).toEqual({
      key: 'Errors.server',
    });
  });

  it('gives the wait in whole minutes, rounded up', () => {
    expect(describeError(new ApiError(429, undefined, 700))).toEqual({
      key: 'Errors.tooManyAttempts',
      values: { minutes: 12 },
    });
  });

  it('never asks to wait less than a minute', () => {
    expect(describeError(new ApiError(429, undefined, 30))).toEqual({
      key: 'Errors.tooManyAttempts',
      values: { minutes: 1 },
    });
    expect(describeError(new ApiError(429, undefined, 0))).toEqual({
      key: 'Errors.tooManyAttempts',
      values: { minutes: 1 },
    });
  });

  it('asks to try later when the wait is unknown', () => {
    expect(describeError(new ApiError(429, undefined))).toEqual({
      key: 'Errors.tooManyAttemptsLater',
    });
  });

  it('describes anything else as unknown', () => {
    expect(describeError(new ApiError(400, undefined))).toEqual({
      key: 'Errors.unknown',
    });
    expect(describeError(new Error('boom'))).toEqual({ key: 'Errors.unknown' });
  });
});
