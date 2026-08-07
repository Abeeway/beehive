import { describe, expect, it, vi } from 'vitest';

import { settleSerialStreamCompletion, startUsbCliTransaction } from '../src/usb-cli-lifecycle.js';

describe('USB CLI startup transaction', () => {
  it('does not commit controls or state when the initial write fails', async () => {
    const error = new DOMException('device has been lost', 'NetworkError');
    const commit = vi.fn();
    const rollback = vi.fn();

    await expect(
      startUsbCliTransaction({
        initialWrite: vi.fn(async () => {
          throw error;
        }),
        commit,
        rollback,
      }),
    ).rejects.toBe(error);

    expect(commit).not.toHaveBeenCalled();
    expect(rollback).toHaveBeenCalledOnce();
  });

  it('rolls back controls and state when commit fails', async () => {
    const error = new Error('could not enter USB CLI state');
    const rollback = vi.fn();

    await expect(
      startUsbCliTransaction({
        initialWrite: vi.fn(async () => {}),
        commit: vi.fn(() => {
          throw error;
        }),
        rollback,
      }),
    ).rejects.toBe(error);

    expect(rollback).toHaveBeenCalledOnce();
  });

  it('preserves the startup failure if rollback also fails', async () => {
    const startupError = new Error('initial write failed');
    const rollbackError = new Error('rollback failed');
    const onRollbackError = vi.fn();

    await expect(
      startUsbCliTransaction({
        initialWrite: vi.fn(async () => {
          throw startupError;
        }),
        commit: vi.fn(),
        rollback: vi.fn(async () => {
          throw rollbackError;
        }),
        onRollbackError,
      }),
    ).rejects.toBe(startupError);

    expect(onRollbackError).toHaveBeenCalledWith(rollbackError);
  });
});

describe('USB serial stream completion', () => {
  it('consumes a rejected pipe promise even when the browser provides no error reason', async () => {
    await expect(settleSerialStreamCompletion(Promise.reject(undefined))).resolves.toBeUndefined();
  });

  it('also resolves after normal pipe completion', async () => {
    await expect(settleSerialStreamCompletion(Promise.resolve())).resolves.toBeUndefined();
  });
});
