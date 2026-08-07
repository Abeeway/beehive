import { describe, expect, it, vi } from 'vitest';

import { createAsyncEventHandler } from '../src/async-event-handler.js';

describe('createAsyncEventHandler', () => {
  it('reports a rejected event action instead of leaving it unhandled', async () => {
    const error = new Error('USB disconnect failed');
    const onError = vi.fn();
    const handler = createAsyncEventHandler(
      vi.fn(async () => Promise.reject(error)),
      onError,
    );

    handler();
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(error));
  });

  it('also reports synchronous errors thrown by an event action', async () => {
    const error = new Error('USB startup failed');
    const onError = vi.fn();
    const handler = createAsyncEventHandler(() => {
      throw error;
    }, onError);

    handler();
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(error));
  });

  it.each([
    ['rejects asynchronously', () => Promise.reject(new Error('async reporter failure'))],
    [
      'throws synchronously',
      () => {
        throw new Error('sync reporter failure');
      },
    ],
  ])('uses console.error when the error reporter %s', async (_description, onError) => {
    const actionError = new Error('event action failed');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = createAsyncEventHandler(() => Promise.reject(actionError), onError);

    try {
      handler();
      await vi.waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith(
          'Async event error reporter failed:',
          expect.any(Error),
          'Original event error:',
          actionError,
        );
      });
    } finally {
      consoleError.mockRestore();
    }
  });
});
