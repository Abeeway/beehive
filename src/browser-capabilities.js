export function hasWebBluetooth(navigatorApi) {
  return 'bluetooth' in navigatorApi;
}

export function getWebBluetoothUnavailableReason(navigatorApi, secureContext = true) {
  if (!secureContext) return 'Web Bluetooth requires HTTPS or localhost.';
  if (!hasWebBluetooth(navigatorApi)) {
    return 'Web Bluetooth is not supported or enabled in this browser.';
  }
  return null;
}

export function hasWebSerial(navigatorApi) {
  return 'serial' in navigatorApi;
}

export function canForgetBluetoothDevice(device) {
  return typeof device?.forget === 'function';
}
