import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSerialReadLoopController } from '../src/serial-read-loop.js';

afterEach(() => vi.useRealTimers());

function deferred() {
  let resolve;
  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

describe('serial read-loop controller', () => {
  it('reports an unexpected end of the serial stream', async () => {
    const onTerminated = vi.fn();
    const controller = createSerialReadLoopController({
      read: vi.fn(async () => ({ done: true })),
      wake: vi.fn(async () => {}),
      cancel: vi.fn(async () => {}),
      onTerminated,
    });

    await controller.start();

    expect(onTerminated).toHaveBeenCalledWith({ expected: false, error: undefined });
  });

  it('reports read failures as unexpected termination', async () => {
    const error = new DOMException('device has been lost', 'NetworkError');
    const onError = vi.fn();
    const onTerminated = vi.fn();
    const controller = createSerialReadLoopController({
      read: vi.fn(async () => {
        throw error;
      }),
      wake: vi.fn(async () => {}),
      cancel: vi.fn(async () => {}),
      onError,
      onTerminated,
    });

    await controller.start();

    expect(onError).toHaveBeenCalledWith(error);
    expect(onTerminated).toHaveBeenCalledWith({ expected: false, error });
  });

  it('does not finish stopping until the pending read exits', async () => {
    const pendingRead = deferred();
    const wake = vi.fn(async () => {});
    const controller = createSerialReadLoopController({
      read: () => pendingRead.promise,
      wake,
      cancel: vi.fn(async () => {}),
    });
    controller.start();

    let stopped = false;
    const stop = controller.stop().then(() => {
      stopped = true;
    });
    await Promise.resolve();

    expect(wake).toHaveBeenCalledOnce();
    expect(stopped).toBe(false);

    pendingRead.resolve({ value: 'user>', done: false });
    await stop;
    expect(stopped).toBe(true);
    expect(controller.isRunning()).toBe(false);
  });

  it('coalesces repeated stop requests', async () => {
    const pendingRead = deferred();
    const wake = vi.fn(async () => {});
    const controller = createSerialReadLoopController({
      read: () => pendingRead.promise,
      wake,
      cancel: vi.fn(async () => {}),
    });
    controller.start();

    const first = controller.stop();
    const second = controller.stop();
    expect(first).toBe(second);
    expect(wake).toHaveBeenCalledOnce();

    pendingRead.resolve({ done: true });
    await first;
  });

  it('can cancel a pending read during connection teardown', async () => {
    const pendingRead = deferred();
    const cancel = vi.fn(async () => pendingRead.resolve({ done: true }));
    const wake = vi.fn(async () => {});
    const onTerminated = vi.fn();
    const controller = createSerialReadLoopController({
      read: () => pendingRead.promise,
      wake,
      cancel,
      onTerminated,
    });
    controller.start();

    await controller.stop({ cancelPendingRead: true });

    expect(cancel).toHaveBeenCalledOnce();
    expect(wake).not.toHaveBeenCalled();
    expect(onTerminated).toHaveBeenCalledWith({ expected: true, error: undefined });
  });

  it('drains arbitrary chunks until the complete stop boundary arrives', async () => {
    const firstRead = deferred();
    const secondRead = deferred();
    const onData = vi.fn();
    const read = vi
      .fn()
      .mockImplementationOnce(() => firstRead.promise)
      .mockImplementationOnce(() => secondRead.promise);
    const controller = createSerialReadLoopController({
      read,
      wake: vi.fn(async () => {}),
      cancel: vi.fn(async () => {}),
      onData,
      isStopBoundary: (buffer) => buffer.includes('user>'),
    });
    controller.start();

    let stopped = false;
    const stop = controller.stop().then(() => {
      stopped = true;
    });
    await Promise.resolve();

    firstRead.resolve({ value: 'us', done: false });
    await Promise.resolve();
    await Promise.resolve();
    expect(stopped).toBe(false);

    secondRead.resolve({ value: 'er>', done: false });
    await stop;

    expect(onData.mock.calls.map(([value]) => value)).toEqual(['us', 'er>']);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('ignores a prompt received before the wake write completes', async () => {
    const firstRead = deferred();
    const secondRead = deferred();
    const wakePending = deferred();
    const read = vi
      .fn()
      .mockImplementationOnce(() => firstRead.promise)
      .mockImplementationOnce(() => secondRead.promise);
    const controller = createSerialReadLoopController({
      read,
      wake: () => wakePending.promise,
      cancel: vi.fn(async () => {}),
      isStopBoundary: (buffer) => buffer.includes('user>'),
    });
    controller.start();

    let stopped = false;
    const stop = controller.stop().then(() => {
      stopped = true;
    });
    firstRead.resolve({ value: 'user>', done: false });
    await Promise.resolve();
    await Promise.resolve();
    expect(stopped).toBe(false);

    wakePending.resolve();
    await Promise.resolve();
    secondRead.resolve({ value: 'user>', done: false });
    await stop;

    expect(read).toHaveBeenCalledTimes(2);
  });

  it('cancels the pending read when the stop boundary times out', async () => {
    vi.useFakeTimers();
    const pendingRead = deferred();
    const cancel = vi.fn(async () => pendingRead.resolve({ done: true }));
    const controller = createSerialReadLoopController({
      read: () => pendingRead.promise,
      wake: vi.fn(async () => {}),
      cancel,
      isStopBoundary: () => false,
      stopTimeoutMs: 1000,
      stopOperation: 'test prompt',
    });
    controller.start();

    const stop = controller.stop();
    const rejection = expect(stop).rejects.toMatchObject({ name: 'DeviceTimeoutError' });
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(1000);
    await rejection;

    expect(cancel).toHaveBeenCalledOnce();
    expect(controller.isRunning()).toBe(false);
  });
});
