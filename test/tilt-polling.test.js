import { afterEach, describe, expect, it, vi } from 'vitest';

import { isTiltPolling, startTiltPolling, stopTiltPolling } from '../src/tilt-polling.js';

afterEach(async () => {
  await stopTiltPolling();
});

function deferred() {
  let resolve;
  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

describe('tilt polling lifecycle', () => {
  it('stops future polling and runs session cleanup once', async () => {
    const requestPending = deferred();
    const cleanup = vi.fn();

    await startTiltPolling({
      request: () => requestPending.promise,
      onError: vi.fn(),
      cleanup,
    });

    expect(isTiltPolling()).toBe(true);
    await stopTiltPolling();
    await stopTiltPolling();

    expect(isTiltPolling()).toBe(false);
    expect(cleanup).toHaveBeenCalledOnce();

    requestPending.resolve();
  });

  it('reports a request failure and cleans up the session', async () => {
    const error = new Error('device disconnected');
    const onError = vi.fn();
    const cleanup = vi.fn();

    await startTiltPolling({
      request: () => Promise.reject(error),
      onError,
      cleanup,
    });

    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(error);
      expect(cleanup).toHaveBeenCalledOnce();
      expect(isTiltPolling()).toBe(false);
    });
  });
});
