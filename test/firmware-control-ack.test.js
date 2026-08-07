import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DFU_CONTROL_RESPONSE_TIMEOUT_MS,
  getFirmwareStatusDescription,
  readFirmwareControlAcknowledgement,
} from '../src/ble-firmware-update.js';

afterEach(() => vi.useRealTimers());

describe('firmware control acknowledgements', () => {
  it('allows DFU session setup to take longer than the generic device timeout', async () => {
    vi.useFakeTimers();
    const acknowledgement = { value: new DataView(Uint8Array.of(0, 0).buffer) };
    const reader = {
      read: vi.fn(
        () => new Promise((resolve) => setTimeout(() => resolve(acknowledgement), 15_000)),
      ),
    };

    const result = readFirmwareControlAcknowledgement(reader, 'enable firmware update');
    await vi.advanceTimersByTimeAsync(15_000);

    await expect(result).resolves.toBe(acknowledgement);
    expect(DFU_CONTROL_RESPONSE_TIMEOUT_MS).toBe(60_000);
  });

  it('uses the status table for the selected hardware family', () => {
    expect(getFirmwareStatusDescription(2, true)).toBe('Storage not initialized');
    expect(getFirmwareStatusDescription(2, false)).toBe('Invalid state');
  });
});
