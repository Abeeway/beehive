import { describe, expect, it } from 'vitest';

import { formatSerialConnectionError } from '../src/serial-errors.js';

describe('serial connection errors', () => {
  it('turns a generic port-open failure into actionable guidance', () => {
    const error = new DOMException('Failed to open serial port.', 'NetworkError');

    expect(formatSerialConnectionError(error)).toContain(
      'The operating system refused to open the selected serial port.',
    );
    expect(formatSerialConnectionError(error)).toContain('verify OS serial-port permissions');
  });

  it('handles a canceled chooser without reporting a device failure', () => {
    expect(
      formatSerialConnectionError(new DOMException('No port selected.', 'NotFoundError')),
    ).toBe('USB device selection was canceled.');
  });
});
