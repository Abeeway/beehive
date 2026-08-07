import { afterEach, describe, expect, it, vi } from 'vitest';

import * as abw from '../src/abw.js';
import { onBleRemoveBondButtonClick } from '../src/ble-remove-bond.js';

describe('Remove Bond', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports a failed bond-removal write and always hides the loader', async () => {
    const writeError = new DOMException('device has been lost', 'NetworkError');
    const originalCharacteristic = abw.services.abeeway_primary.chars.custom_simple_cmd.obj;
    abw.services.abeeway_primary.chars.custom_simple_cmd.obj = {
      writeValueWithoutResponse: vi.fn(async () => Promise.reject(writeError)),
    };
    const loader = { style: { display: 'none' } };
    const logElement = {
      append: vi.fn(),
      scrollTop: 0,
      scrollHeight: 0,
    };
    vi.stubGlobal('loader_div', loader);
    vi.stubGlobal('log_div', logElement);
    vi.stubGlobal('gblDevEUIHex', 'ABF200000715');
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );

    try {
      await onBleRemoveBondButtonClick();
    } finally {
      abw.services.abeeway_primary.chars.custom_simple_cmd.obj = originalCharacteristic;
    }

    expect(loader.style.display).toBe('none');
    expect(logElement.append).toHaveBeenCalledWith(expect.stringContaining('Argh! NetworkError'));
  });
});
