/**
 * Disconnect a Bluetooth device and verify that GATT is no longer connected.
 * Pre-disconnect cleanup is best-effort; GATT disconnect errors propagate.
 *
 * @param {{gatt?: {connected: boolean, disconnect: () => void}}} device
 * @param {{
 *   beforeDisconnect?: () => Promise<void>,
 *   onBeforeDisconnectError?: (error: unknown) => void,
 * }} [options]
 */
export async function disconnectGattDevice(
  device,
  { beforeDisconnect = async () => {}, onBeforeDisconnectError = () => {} } = {},
) {
  if (!device?.gatt) throw new Error('No Bluetooth GATT device is selected.');
  if (!device.gatt.connected) return;

  try {
    await beforeDisconnect();
  } catch (error) {
    try {
      onBeforeDisconnectError(error);
    } catch {
      // Session cleanup and its reporter are best-effort. Neither may prevent
      // the actual GATT disconnect below.
    }
  }
  if (!device.gatt.connected) return;

  device.gatt.disconnect();
  if (device.gatt.connected) {
    throw new Error('The Bluetooth device remained connected after the disconnect request.');
  }
}
