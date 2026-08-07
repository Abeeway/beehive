export const ConnectionState = Object.freeze({
  IDLE: 'idle',
  BLE_SELECTED: 'ble-selected',
  BLE_CONNECTING: 'ble-connecting',
  BLE_CONNECTED: 'ble-connected',
  BLE_CLI: 'ble-cli',
  BLE_DISCONNECTING: 'ble-disconnecting',
  USB_CONNECTING: 'usb-connecting',
  USB_CONNECTED: 'usb-connected',
  USB_CLI: 'usb-cli',
});

const STATE_VALUES = new Set(Object.values(ConnectionState));

/** @typedef {(typeof ConnectionState)[keyof typeof ConnectionState]} ConnectionStateValue */

/**
 * @typedef {{
 *   deviceName: HTMLElement,
 *   connectionStatus: HTMLElement,
 *   requestBluetooth: HTMLButtonElement,
 *   forgetBluetooth: HTMLButtonElement,
 *   connectBluetooth: HTMLButtonElement,
 *   disconnectBluetooth: HTMLButtonElement,
 *   refreshBluetooth: HTMLButtonElement,
 *   connectUsb: HTMLButtonElement,
 *   disconnectUsb: HTMLButtonElement,
 *   bluetoothServices: HTMLElement,
 *   usbServices: HTMLElement,
 * }} ConnectionUi
 */

/**
 * @param {ConnectionUi} ui
 */
export function createConnectionStateController(ui) {
  /** @type {{state: ConnectionStateValue, deviceName: string, family: string}} */
  let current = { state: ConnectionState.IDLE, deviceName: '', family: '' };

  function render() {
    const { state, deviceName, family } = current;
    const isIdle = state === ConnectionState.IDLE;
    const isBleSelected = state === ConnectionState.BLE_SELECTED;
    const isBleConnected = state === ConnectionState.BLE_CONNECTED;
    const isBleCli = state === ConnectionState.BLE_CLI;
    const isUsbConnected = state === ConnectionState.USB_CONNECTED;
    const isUsbCli = state === ConnectionState.USB_CLI;

    ui.deviceName.textContent = deviceName;
    ui.connectionStatus.textContent = statusText(state, family);

    setVisible(ui.requestBluetooth, isIdle);
    setVisible(ui.connectUsb, isIdle);
    setVisible(ui.forgetBluetooth, isBleSelected || isBleConnected || isBleCli);
    setVisible(ui.connectBluetooth, isBleSelected);
    setVisible(ui.disconnectBluetooth, isBleConnected || isBleCli);
    setVisible(ui.refreshBluetooth, isBleSelected || isBleConnected);
    setVisible(ui.disconnectUsb, isUsbConnected || isUsbCli);
    setVisible(ui.bluetoothServices, isBleConnected, 'block');
    setVisible(ui.usbServices, isUsbConnected, 'block');

    ui.requestBluetooth.disabled = !isIdle;
    ui.connectUsb.disabled = !isIdle;
    ui.connectBluetooth.disabled = !isBleSelected;
    ui.disconnectBluetooth.disabled = !(isBleConnected || isBleCli);
    ui.forgetBluetooth.disabled = !(isBleSelected || isBleConnected || isBleCli);
    ui.refreshBluetooth.disabled = !(isBleSelected || isBleConnected);
    ui.disconnectUsb.disabled = !(isUsbConnected || isUsbCli);
  }

  return {
    /**
     * @param {ConnectionStateValue} state
     * @param {{deviceName?: string, family?: string}} [details]
     */
    transition(state, details = {}) {
      if (!STATE_VALUES.has(state)) throw new Error(`Unknown connection state: ${state}`);
      current = {
        state,
        deviceName:
          details.deviceName ?? (state === ConnectionState.IDLE ? '' : current.deviceName),
        family: details.family ?? (state === ConnectionState.IDLE ? '' : current.family),
      };
      render();
    },

    getSnapshot() {
      return { ...current };
    },
  };
}

/** @param {ConnectionStateValue} state @param {string} family */
function statusText(state, family) {
  switch (state) {
    case ConnectionState.BLE_SELECTED:
      return '- Not Connected';
    case ConnectionState.BLE_CONNECTING:
      return '- Connecting...';
    case ConnectionState.BLE_CONNECTED:
    case ConnectionState.BLE_CLI:
    case ConnectionState.USB_CONNECTED:
    case ConnectionState.USB_CLI:
      return family ? `- Connected (${family})` : '- Connected';
    case ConnectionState.BLE_DISCONNECTING:
      return '- Disconnecting...';
    case ConnectionState.USB_CONNECTING:
      return '- Opening USB...';
    default:
      return '';
  }
}

function setVisible(element, visible, display = 'inline-block') {
  element.style.display = visible ? display : 'none';
}

let browserController;

export function getConnectionStateController() {
  if (!browserController) browserController = createConnectionStateController(getBrowserUi());
  return browserController;
}

function getBrowserUi() {
  return {
    deviceName: requireElement('device_name_span'),
    connectionStatus: requireElement('connection_status_span'),
    requestBluetooth: requireButton('request_bluetooth_device_button'),
    forgetBluetooth: requireButton('forget_bluetooth_device_button'),
    connectBluetooth: requireButton('connect_bluetooth_device_button'),
    disconnectBluetooth: requireButton('disconnect_bluetooth_device_button'),
    refreshBluetooth: requireButton('refresh_connection_status_button'),
    connectUsb: requireButton('usb_connect_device_button'),
    disconnectUsb: requireButton('usb_disconnect_device_button'),
    bluetoothServices: requireElement('bluetooth_services_div'),
    usbServices: requireElement('usb_services_div'),
  };
}

function requireElement(id) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing connection UI element #${id}`);
  return element;
}

function requireButton(id) {
  return /** @type {HTMLButtonElement} */ (requireElement(id));
}
