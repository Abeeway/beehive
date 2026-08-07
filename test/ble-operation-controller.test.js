import { describe, expect, it, vi } from 'vitest';

import {
  BleOperationBusyError,
  createBleOperationController,
} from '../src/ble-operation-controller.js';

describe('BLE operation controller', () => {
  it('rejects a second operation while the shared BLE device is reserved', async () => {
    const controller = createBleOperationController();
    let finishFirstOperation;
    const firstOperation = controller.runExclusive(
      'start Bluetooth CLI',
      () => new Promise((resolve) => (finishFirstOperation = resolve)),
    );
    const secondAction = vi.fn();

    await expect(controller.runExclusive('start tilt monitoring', secondAction)).rejects.toEqual(
      expect.objectContaining({
        name: 'BleOperationBusyError',
        requestedOperation: 'start tilt monitoring',
        activeOperation: 'start Bluetooth CLI',
      }),
    );
    expect(secondAction).not.toHaveBeenCalled();
    expect(controller.getSnapshot()).toEqual({ name: 'start Bluetooth CLI' });

    finishFirstOperation();
    await firstOperation;
    expect(controller.getSnapshot()).toBeNull();
  });

  it('releases the reservation when an operation fails', async () => {
    const controller = createBleOperationController();
    const failure = new Error('notification startup failed');

    await expect(
      controller.runExclusive('start Bluetooth CLI', () => Promise.reject(failure)),
    ).rejects.toBe(failure);

    await expect(controller.runExclusive('start tilt monitoring', () => 'started')).resolves.toBe(
      'started',
    );
  });

  it('returns a typed error containing both operation names', () => {
    const controller = createBleOperationController();
    const reservation = controller.acquire('export Bluetooth configuration');

    try {
      expect(() => controller.acquire('read Bluetooth device information')).toThrow(
        BleOperationBusyError,
      );
      expect(() => controller.acquire('read Bluetooth device information')).toThrow(
        'export Bluetooth configuration',
      );
    } finally {
      reservation.release();
    }
  });
});
