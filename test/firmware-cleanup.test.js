import { describe, expect, it, vi } from 'vitest';

import * as abw from '../src/abw.js';
import { cleanupFirmwareUpdateResources } from '../src/ble-firmware-update.js';

function reader() {
  return {
    cancel: vi.fn(async () => {}),
    releaseLock: vi.fn(),
  };
}

describe('firmware update cleanup', () => {
  it('releases the notification reader and stops partially started notifications', async () => {
    const eventReader = reader();
    const characteristic = { stopNotifications: vi.fn(async () => {}) };

    await cleanupFirmwareUpdateResources({
      eventReader,
      characteristic,
      notificationsStartAttempted: true,
    });

    expect(eventReader.cancel).toHaveBeenCalledOnce();
    expect(eventReader.releaseLock).toHaveBeenCalledOnce();
    expect(characteristic.stopNotifications).toHaveBeenCalledOnce();
  });

  it('does not stop notifications before startup has been attempted', async () => {
    const characteristic = { stopNotifications: vi.fn(async () => {}) };

    await cleanupFirmwareUpdateResources({
      eventReader: null,
      characteristic,
      notificationsStartAttempted: false,
    });

    expect(characteristic.stopNotifications).not.toHaveBeenCalled();
  });

  it('continues cleanup when one resource fails', async () => {
    const eventReader = reader();
    eventReader.cancel.mockRejectedValue(new Error('stream closed'));
    const characteristic = { stopNotifications: vi.fn(async () => {}) };
    const errors = [];

    await cleanupFirmwareUpdateResources({
      eventReader,
      characteristic,
      notificationsStartAttempted: true,
      onError: (message) => errors.push(message),
    });

    expect(eventReader.releaseLock).toHaveBeenCalledOnce();
    expect(characteristic.stopNotifications).toHaveBeenCalledOnce();
    expect(errors[0]).toContain('could not cancel the notification reader');
  });

  it('sends a requested DFU abort before cancelling readers and stopping notifications', async () => {
    const calls = [];
    const eventReader = reader();
    eventReader.cancel.mockImplementation(async () => calls.push('cancel-reader'));
    const characteristic = {
      writeValueWithoutResponse: vi.fn(async (value) => {
        calls.push('abort');
        expect([...value]).toEqual([abw.WR_ABORT_DFU]);
      }),
      stopNotifications: vi.fn(async () => calls.push('stop-notifications')),
    };

    const result = await cleanupFirmwareUpdateResources({
      eventReader,
      characteristic,
      notificationsStartAttempted: true,
      abortDfu: true,
    });

    expect(result).toEqual({ abortSent: true });
    expect(calls).toEqual(['abort', 'cancel-reader', 'stop-notifications']);
  });

  it('continues local cleanup when the device-side DFU abort fails', async () => {
    const eventReader = reader();
    const characteristic = {
      writeValueWithoutResponse: vi.fn(async () => {
        throw new DOMException('device has been lost', 'NetworkError');
      }),
      stopNotifications: vi.fn(async () => {}),
    };
    const errors = [];

    const result = await cleanupFirmwareUpdateResources({
      eventReader,
      characteristic,
      notificationsStartAttempted: true,
      abortDfu: true,
      onError: (message) => errors.push(message),
    });

    expect(result).toEqual({ abortSent: false });
    expect(eventReader.cancel).toHaveBeenCalledOnce();
    expect(characteristic.stopNotifications).toHaveBeenCalledOnce();
    expect(errors[0]).toContain('could not abort the device DFU session');
  });

  it('does not send an abort after a successful update', async () => {
    const characteristic = {
      writeValueWithoutResponse: vi.fn(async () => {}),
      stopNotifications: vi.fn(async () => {}),
    };

    await cleanupFirmwareUpdateResources({
      eventReader: null,
      characteristic,
      notificationsStartAttempted: true,
      abortDfu: false,
    });

    expect(characteristic.writeValueWithoutResponse).not.toHaveBeenCalled();
  });
});
