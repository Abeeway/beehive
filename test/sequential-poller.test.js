import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSequentialPoller } from '../src/sequential-poller.js';

afterEach(() => vi.useRealTimers());

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe('sequential poller', () => {
  it('never overlaps asynchronous requests', async () => {
    vi.useFakeTimers();
    const first = deferred();
    const task = vi
      .fn()
      .mockImplementationOnce(() => first.promise)
      .mockResolvedValue(undefined);
    const poller = createSequentialPoller({ task, intervalMs: 1000 });

    poller.start();
    await vi.advanceTimersByTimeAsync(5000);
    expect(task).toHaveBeenCalledOnce();

    first.resolve();
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(2);
    poller.stop();
  });

  it('catches a request failure and stops polling', async () => {
    const failure = deferred();
    const onError = vi.fn();
    const poller = createSequentialPoller({
      task: () => failure.promise,
      intervalMs: 1000,
      onError,
    });
    poller.start();

    failure.reject(new Error('device disconnected'));
    await Promise.resolve();
    await Promise.resolve();

    expect(onError).toHaveBeenCalledOnce();
    expect(poller.isRunning()).toBe(false);
  });

  it('suppresses an in-flight failure after cancellation', async () => {
    const failure = deferred();
    const onError = vi.fn();
    const poller = createSequentialPoller({
      task: () => failure.promise,
      intervalMs: 1000,
      onError,
    });
    poller.start();
    poller.stop();

    failure.reject(new Error('expected cancellation failure'));
    await Promise.resolve();
    await Promise.resolve();

    expect(onError).not.toHaveBeenCalled();
  });
});
