export function formatSerialConnectionError(error) {
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  const message =
    error instanceof Error || error instanceof DOMException ? error.message : String(error);

  if (name === 'NotFoundError') return 'USB device selection was canceled.';
  if (name === 'InvalidStateError') {
    return 'The selected serial port is already open. Close other BeeHive tabs and reconnect the device.';
  }
  if (name === 'NetworkError') {
    return [
      'The operating system refused to open the selected serial port.',
      'Close serial terminals and other BeeHive tabs, unplug/replug the device, and verify OS serial-port permissions.',
      `Browser detail: ${message}`,
    ].join('\n');
  }
  if (name === 'SecurityError') {
    return `Serial-port access was blocked by the browser or page permissions. Browser detail: ${message}`;
  }
  return `Failed to connect to the USB serial device: ${message}`;
}
