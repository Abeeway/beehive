import { describe, expect, it } from 'vitest';

import { ConnectionState, createConnectionStateController } from '../src/connection-state.js';

function element() {
  return { textContent: '', style: { display: '' }, disabled: false };
}

function createUi() {
  return {
    deviceName: element(),
    connectionStatus: element(),
    requestBluetooth: element(),
    forgetBluetooth: element(),
    connectBluetooth: element(),
    disconnectBluetooth: element(),
    refreshBluetooth: element(),
    connectUsb: element(),
    disconnectUsb: element(),
    bluetoothServices: element(),
    usbServices: element(),
  };
}

describe('connection state controller', () => {
  it('renders an exclusive idle state', () => {
    const ui = createUi();
    const controller = createConnectionStateController(ui);

    controller.transition(ConnectionState.IDLE);

    expect(ui.deviceName.textContent).toBe('');
    expect(ui.connectionStatus.textContent).toBe('');
    expect(ui.requestBluetooth.style.display).toBe('inline-block');
    expect(ui.connectUsb.style.display).toBe('inline-block');
    expect(ui.bluetoothServices.style.display).toBe('none');
    expect(ui.usbServices.style.display).toBe('none');
  });

  it('renders BLE selection and connection states', () => {
    const ui = createUi();
    const controller = createConnectionStateController(ui);

    controller.transition(ConnectionState.BLE_SELECTED, { deviceName: 'ABF200000715' });
    expect(ui.connectionStatus.textContent).toBe('- Not Connected');
    expect(ui.connectBluetooth.style.display).toBe('inline-block');
    expect(ui.forgetBluetooth.style.display).toBe('inline-block');
    expect(ui.connectUsb.style.display).toBe('none');

    controller.transition(ConnectionState.BLE_CONNECTING);
    expect(ui.connectionStatus.textContent).toBe('- Connecting...');
    expect(ui.connectBluetooth.style.display).toBe('none');

    controller.transition(ConnectionState.BLE_CONNECTED, {
      deviceName: '20635FF200000715',
      family: 'AT3',
    });
    expect(ui.connectionStatus.textContent).toBe('- Connected (AT3)');
    expect(ui.disconnectBluetooth.style.display).toBe('inline-block');
    expect(ui.bluetoothServices.style.display).toBe('block');
    expect(ui.usbServices.style.display).toBe('none');

    controller.transition(ConnectionState.BLE_CLI);
    expect(ui.connectionStatus.textContent).toBe('- Connected (AT3)');
    expect(ui.disconnectBluetooth.style.display).toBe('inline-block');
    expect(ui.refreshBluetooth.style.display).toBe('none');
    expect(ui.bluetoothServices.style.display).toBe('none');
  });

  it('renders USB states without exposing BLE controls', () => {
    const ui = createUi();
    const controller = createConnectionStateController(ui);

    controller.transition(ConnectionState.USB_CONNECTING);
    expect(ui.connectionStatus.textContent).toBe('- Opening USB...');
    expect(ui.requestBluetooth.style.display).toBe('none');
    expect(ui.disconnectUsb.style.display).toBe('none');

    controller.transition(ConnectionState.USB_CONNECTED, {
      deviceName: '20635FF200000715',
      family: 'AT3',
    });
    expect(ui.connectionStatus.textContent).toBe('- Connected (AT3)');
    expect(ui.disconnectUsb.style.display).toBe('inline-block');
    expect(ui.usbServices.style.display).toBe('block');
    expect(ui.bluetoothServices.style.display).toBe('none');

    controller.transition(ConnectionState.USB_CLI);
    expect(ui.connectionStatus.textContent).toBe('- Connected (AT3)');
    expect(ui.disconnectUsb.style.display).toBe('inline-block');
    expect(ui.usbServices.style.display).toBe('none');
  });

  it('rejects unknown states', () => {
    const controller = createConnectionStateController(createUi());
    expect(() => controller.transition('broken')).toThrow('Unknown connection state');
  });
});
