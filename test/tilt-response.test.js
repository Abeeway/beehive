import { describe, expect, it } from 'vitest';

import {
  createDelimitedResponseAccumulator,
  formatTiltAngle,
  parseAccelerationResponse,
} from '../src/tilt-response.js';

describe('tilt response parsing', () => {
  it('parses markers including x at index zero', () => {
    expect(parseAccelerationResponse('x: 0\r\ny: -12\r\nz: 34\r\nOK')).toEqual({
      x: 0,
      y: -12,
      z: 34,
    });
  });

  it('rejects missing or out-of-order markers', () => {
    expect(parseAccelerationResponse('x: 1\ny: 2\nOK')).toBeNull();
    expect(parseAccelerationResponse('z: 3\ny: 2\nx: 1')).toBeNull();
  });

  it('preserves zero-degree angles', () => {
    expect(formatTiltAngle(0).trim()).toBe('0.0°');
    expect(formatTiltAngle(undefined).trim()).toBe('');
  });

  it('recognizes a CLI terminator split across notification chunks', () => {
    const accumulator = createDelimitedResponseAccumulator('OK');

    expect(accumulator.push('x: 1\r\ny: 2\r\nz: 3\r\nO')).toBeNull();
    expect(accumulator.push('K\r\nuser>')).toBe('x: 1\r\ny: 2\r\nz: 3\r\nOK');
    expect(accumulator.push('\r\nx: 4\r\ny: 5\r\nz: 6\r\nOK')).toBe(
      '\r\nuser>\r\nx: 4\r\ny: 5\r\nz: 6\r\nOK',
    );
  });

  it('discards an incomplete response when reset', () => {
    const accumulator = createDelimitedResponseAccumulator('OK');
    accumulator.push('stale response O');

    accumulator.reset();

    expect(accumulator.push('fresh response OK')).toBe('fresh response OK');
  });
});
