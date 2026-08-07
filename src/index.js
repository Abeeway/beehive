import './style.css';

import { createAsyncEventHandler } from './async-event-handler.js';
import { BleOperationBusyError, runExclusiveBleOperation } from './ble-operation-controller.js';
import { getWebBluetoothUnavailableReason, hasWebBluetooth } from './browser-capabilities.js';
import { ConnectionState, getConnectionStateController } from './connection-state.js';

import {
  log,
  onRequestBluetoothDeviceButtonClick,
  onForgetBluetoothDeviceButtonClick,
  onConnectBluetoothDeviceButtonClick,
  onDisconnectBluetoothDeviceButtonClick,
  onRefreshConnectionStatusButtonClick,
} from './ble-connection-mgmt.js';

import { onGetBluetoothDeviceInfoButtonClick } from './ble-get-device-info.js';
import { onBleImportConfigButtonClick } from './ble-import-config.js';
import { onBleExportConfigButtonClick, onBleSaveConfigButtonClick } from './ble-export-config.js';
import { onBleStartCliButtonClick, onArrowUpDn } from './ble-cli.js';
import { onBleFirmwareUpdateButtonClick } from './ble-firmware-update.js';
import { onBleRemoveBondButtonClick } from './ble-remove-bond.js';
import { onTiltMonitoringButtonClick } from './ble-cli-tilt-monitoring.js';
import { stopTiltPolling } from './tilt-polling.js';
// import { onTiltMonitoringButtonClick} from './ble-tilt-monitoring.js';

import {
  onUsbConnectDeviceButtonClick,
  onUsbDisconnectDeviceButtonClick,
  onUsbStartCliButtonClick,
} from './usb-cli.js';
import { onUsbImportConfigButtonClick } from './usb-import-config.js';
import { onUsbExportConfigButtonClick } from './usb-export-config.js';
import { FW_VERSION } from './version.js';

import { CONNECTION_ALERT, API_ALERT } from './abw.js';

function recoverFromAsyncUiError(error) {
  log(`Argh! ${error}`);
  loader_div.style.display = 'none';
}

function handleAsyncUiAction(action) {
  return createAsyncEventHandler(action, recoverFromAsyncUiError);
}

function handleBleUiAction(name, action) {
  return createAsyncEventHandler(
    () => runExclusiveBleOperation(name, action),
    (error) => {
      if (error instanceof BleOperationBusyError) {
        log(`> ${error.message}`);
        return;
      }
      recoverFromAsyncUiError(error);
    },
  );
}

function isWebBluetoothEnabled() {
  if (hasWebBluetooth(navigator)) {
    return true;
  } else {
    log(API_ALERT);
    return false;
  }
}

window.onload = () => {
  window.name = 'beehive';
  getConnectionStateController().transition(ConnectionState.IDLE);

  document.getElementById('version-label').textContent = FW_VERSION;

  // const version_select = document.getElementById("version-select");
  // const currentVersion = version_select.dataset.currentVersion;
  // try {
  //     const res = await fetch("/beehive/versions.json", { cache: "no-cache" });
  //     if (!res.ok) throw new Error("Failed to load versions.json");

  //     const versions = await res.json();

  //     versions.forEach(v => {
  //     const option = document.createElement("option");
  //     option.value = v.url;
  //     option.textContent = v.label;
  //     if (v.id === currentVersion) {
  //         option.selected = true;
  //     }
  //     version_select.appendChild(option);
  //     });

  //     version_select.addEventListener("change", (e) => {
  //     const url = e.target.value;
  //     if (url) {
  //         window.location.href = url;
  //     }
  //     });
  // } catch (err) {
  //     console.error("Error loading versions:", err);
  // }

  window.addEventListener('beforeunload', function (e) {
    // Modern browsers ignore custom text, they show their own message.
    e.preventDefault();
    e.returnValue = '';
  });

  save_config_button.addEventListener('click', handleAsyncUiAction(onBleSaveConfigButtonClick));
  document.querySelector('#save-confirm-modal .modal-close').addEventListener('click', function () {
    document.querySelector('#save-confirm-modal').style.display = 'none';
  });

  command_input.addEventListener('keydown', function (event) {
    onArrowUpDn(event, this);
  });

  usb_connect_device_button.addEventListener(
    'click',
    handleAsyncUiAction(onUsbConnectDeviceButtonClick),
  );
  usb_disconnect_device_button.addEventListener(
    'click',
    handleAsyncUiAction(onUsbDisconnectDeviceButtonClick),
  );
  usb_import_config_button.addEventListener(
    'click',
    handleAsyncUiAction(onUsbImportConfigButtonClick),
  );
  usb_export_config_button.addEventListener(
    'click',
    handleAsyncUiAction(onUsbExportConfigButtonClick),
  );
  usb_start_cli_button.addEventListener('click', handleAsyncUiAction(onUsbStartCliButtonClick));

  const requestBluetoothDevice = handleBleUiAction(
    'select and connect a Bluetooth device',
    onRequestBluetoothDeviceButtonClick,
  );
  request_bluetooth_device_button.addEventListener('click', function () {
    const unavailableReason = getWebBluetoothUnavailableReason(navigator, window.isSecureContext);
    if (unavailableReason) {
      log(`ALERT: ${unavailableReason}`);
      return;
    }
    requestBluetoothDevice();
  });

  log_div.addEventListener('mouseup', () => {
    const selection = window.getSelection();
    if (selection && selection.isCollapsed) {
      command_input.focus();
    }
  });

  if (isWebBluetoothEnabled()) {
    if (/Chrome\/(\d+\.\d+.\d+.\d+)/.test(navigator.userAgent)) {
      if (55 > parseInt(RegExp.$1)) {
        log('WARNING! This App works with Chrome ' + 55 + ' or later.');
      }
    }

    forget_bluetooth_device_button.addEventListener(
      'click',
      handleBleUiAction('forget the Bluetooth device', onForgetBluetoothDeviceButtonClick),
    );
    connect_bluetooth_device_button.addEventListener(
      'click',
      handleBleUiAction('connect the Bluetooth device', onConnectBluetoothDeviceButtonClick),
    );
    disconnect_bluetooth_device_button.addEventListener(
      'click',
      handleBleUiAction('disconnect the Bluetooth device', onDisconnectBluetoothDeviceButtonClick),
    );
    refresh_connection_status_button.addEventListener(
      'click',
      handleBleUiAction('refresh the Bluetooth connection', onRefreshConnectionStatusButtonClick),
    );

    get_bluetooth_device_info_button.addEventListener(
      'click',
      handleBleUiAction('read Bluetooth device information', onGetBluetoothDeviceInfoButtonClick),
    );
    import_config_button.addEventListener(
      'click',
      handleBleUiAction('import Bluetooth configuration', onBleImportConfigButtonClick),
    );
    export_config_button.addEventListener(
      'click',
      handleBleUiAction('export Bluetooth configuration', onBleExportConfigButtonClick),
    );
    start_cli_button.addEventListener(
      'click',
      handleBleUiAction('start Bluetooth CLI', onBleStartCliButtonClick),
    );
    // stop_cli_button.addEventListener('click', function() {
    //     onBleStopCliButtonClick();
    // });

    firmware_update_button.addEventListener('click', function () {
      if (gblIsAT2) {
        handleBleUiAction('update Bluetooth firmware', () =>
          onBleFirmwareUpdateButtonClick(true),
        )();
      } else {
        select_fw_type_modal.style.display = 'block';
      }
    });

    mcu_fw_upgrade_button.addEventListener('click', function () {
      select_fw_type_modal.style.display = 'none';
      handleBleUiAction('update MCU firmware over Bluetooth', () =>
        onBleFirmwareUpdateButtonClick(true),
      )();
    });

    ble_fw_upgrade_button.addEventListener('click', function () {
      select_fw_type_modal.style.display = 'none';
      handleBleUiAction('update BLE firmware', () => onBleFirmwareUpdateButtonClick(false))();
    });

    document
      .querySelector('#select_fw_type_modal .modal-close')
      .addEventListener('click', function () {
        select_fw_type_modal.style.display = 'none';
      });

    remove_bond_button.addEventListener(
      'click',
      handleBleUiAction('remove the Bluetooth bond', onBleRemoveBondButtonClick),
    );

    tilt_monitoring_button.addEventListener(
      'click',
      handleBleUiAction('start tilt monitoring', onTiltMonitoringButtonClick),
    );

    document
      .querySelector('#tilt_monitoring_modal .modal-close')
      .addEventListener('click', function () {
        tilt_monitoring_modal.style.display = 'none';
        handleBleUiAction('stop tilt monitoring', stopTiltPolling)();
      });

    log(CONNECTION_ALERT);
  }
};
