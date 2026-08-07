import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DeviceTimeoutError,
  isDeviceTimeoutError,
  withDeviceTimeout,
} from '../src/device-timeout.js';

afterEach(() => vi.useRealTimers());

describe('device response timeout', () => {
  it('returns a response received before the deadline', async () => {
    await expect(withDeviceTimeout(Promise.resolve('OK'), 'test response', 100)).resolves.toBe(
      'OK',
    );
  });

  it('rejects a device operation after the deadline', async () => {
    vi.useFakeTimers();
    const result = withDeviceTimeout(new Promise(() => {}), 'configuration notification', 10_000);

    const rejection = expect(result).rejects.toMatchObject({
      name: 'DeviceTimeoutError',
      message: 'Device did not respond within 10 seconds (configuration notification).',
    });
    await vi.advanceTimersByTimeAsync(10_000);
    await rejection;
  });

  it('recognizes timeout errors', () => {
    expect(isDeviceTimeoutError(new DeviceTimeoutError('test', 1000))).toBe(true);
    expect(isDeviceTimeoutError(new Error('different failure'))).toBe(false);
  });
});
