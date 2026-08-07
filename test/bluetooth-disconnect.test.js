import { describe, expect, it, vi } from 'vitest';

import { disconnectGattDevice } from '../src/bluetooth-disconnect.js';

function device(connected = true) {
  const value = {
    gatt: {
      connected,
      disconnect: vi.fn(() => {
        value.gatt.connected = false;
      }),
    },
  };
  return value;
}

describe('Bluetooth GATT disconnect', () => {
  it('does nothing when the device is already disconnected', async () => {
    const target = device(false);
    const beforeDisconnect = vi.fn(async () => {});

    await disconnectGattDevice(target, { beforeDisconnect });

    expect(beforeDisconnect).not.toHaveBeenCalled();
    expect(target.gatt.disconnect).not.toHaveBeenCalled();
  });

  it('accepts a disconnect caused while stopping the active operation', async () => {
    const target = device();

    await disconnectGattDevice(target, {
      beforeDisconnect: vi.fn(async () => {
        target.gatt.connected = false;
      }),
    });

    expect(target.gatt.disconnect).not.toHaveBeenCalled();
  });

  it('still disconnects when active-session cleanup fails', async () => {
    const target = device();
    const cleanupError = new DOMException('device write failed', 'NetworkError');
    const onBeforeDisconnectError = vi.fn();

    await disconnectGattDevice(target, {
      beforeDisconnect: vi.fn(async () => {
        throw cleanupError;
      }),
      onBeforeDisconnectError,
    });

    expect(onBeforeDisconnectError).toHaveBeenCalledWith(cleanupError);
    expect(target.gatt.disconnect).toHaveBeenCalledOnce();
    expect(target.gatt.connected).toBe(false);
  });

  it('disconnects and verifies the GATT state', async () => {
    const target = device();
    await disconnectGattDevice(target);
    expect(target.gatt.disconnect).toHaveBeenCalledOnce();
    expect(target.gatt.connected).toBe(false);
  });

  it('propagates disconnect errors without changing the connected state', async () => {
    const target = device();
    target.gatt.disconnect.mockImplementation(() => {
      throw new DOMException('disconnect failed', 'NetworkError');
    });

    await expect(disconnectGattDevice(target)).rejects.toMatchObject({ name: 'NetworkError' });
    expect(target.gatt.connected).toBe(true);
  });

  it('rejects when the browser leaves GATT connected', async () => {
    const target = device();
    target.gatt.disconnect.mockImplementation(() => {});

    await expect(disconnectGattDevice(target)).rejects.toThrow('remained connected');
    expect(target.gatt.connected).toBe(true);
  });
});
