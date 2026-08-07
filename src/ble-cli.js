import * as abw from './abw.js';
import { createAsyncEventHandler } from './async-event-handler.js';
import { runExclusiveBleOperation } from './ble-operation-controller.js';
import { log, streamLog, setBLESpeed } from './ble-connection-mgmt.js';
import { BleDeviceCliSession } from './ble-device-cli-session.js';
import { ConnectionState, getConnectionStateController } from './connection-state.js';
import { onUsbCliCmdKeypressEvent, onUsbStopCliButtonClick } from './usb-cli.js';
import { isTiltPolling, stopTiltPolling } from './tilt-polling.js';

let AT2_CMD_CHUNK_SIZE = 19;
let AT3_CMD_CHUNK_SIZE = 153; // 153;
let activeBleCliSession = null;
let bleCliStartInProgress = false;

export const cmdHistory = [];
export let cmdIndex = 0;
export function onArrowUpDn(kbdEvent, inputElement) {
  switch (kbdEvent.code) {
    case 'ArrowUp':
      if (cmdIndex > 0) {
        cmdIndex -= 1;
        setTimeout(() => {
          inputElement.value = cmdHistory[cmdIndex];
        }, 50);
      }
      break;
    case 'ArrowDown':
      if (cmdIndex < cmdHistory.length) {
        cmdIndex += 1;
        if (cmdIndex == cmdHistory.length) {
          inputElement.value = '';
        } else {
          inputElement.value = cmdHistory[cmdIndex];
        }
      }
      break;
    default:
  }
}

export function addToCmdHistory(cmd) {
  if (
    cmd != '' &&
    cmd != cmdHistory[cmdHistory.length - 1] &&
    cmd != '123' // TODO: Find a better way to detect if it is a password!
  ) {
    cmdHistory.push(cmd);
  }
  cmdIndex = cmdHistory.length;
}

export async function onBleCliCmdKeypressEvent(e) {
  if (e.key !== 'Enter') {
    return;
  }
  try {
    let cmd_chunk_size = gblIsAT2 ? AT2_CMD_CHUNK_SIZE : AT3_CMD_CHUNK_SIZE;

    let cmd = command_input.value;
    command_input.value = '';
    addToCmdHistory(cmd);
    log(cmd);

    const encoder = new TextEncoder('ascii');
    const chr_custom_send_cli_cmd = abw.services.abeeway_primary.chars.custom_send_cli_cmd.obj;
    while (cmd.length > cmd_chunk_size) {
      const cmdChunk = cmd.substring(0, cmd_chunk_size);
      cmd = cmd.substring(cmd_chunk_size);
      await chr_custom_send_cli_cmd.writeValueWithoutResponse(encoder.encode(cmdChunk));
    }
    await chr_custom_send_cli_cmd.writeValueWithoutResponse(encoder.encode(cmd + '\r\n'));
  } catch (error) {
    log('Argh! ' + error);
  }
}

function onCliCommandResponse(event) {
  let val = new TextDecoder('ascii').decode(event.target.value);
  streamLog(val);
}

export async function onBleStartCliButtonClick() {
  if (bleCliStartInProgress) {
    log('BLE CLI startup is already in progress.');
    return;
  }
  bleCliStartInProgress = true;
  let session;

  try {
    loader_div.style.display = 'block';
    log(`Starting the CLI...`);

    await closeActiveBleCliSession();

    await setBLESpeed(abw.WR_VERY_FAST_CONN);

    const chr_configuration = abw.services.abeeway_primary.chars.configuration.obj;
    const chr_custom_simple_cmd = abw.services.abeeway_primary.chars.custom_simple_cmd.obj;
    const chr_custom_send_cli_cmd = abw.services.abeeway_primary.chars.custom_send_cli_cmd.obj;
    const chr_custom_rcv_serial_data =
      abw.services.abeeway_primary.chars.custom_rcv_serial_data.obj;

    session = new BleDeviceCliSession({
      configurationCharacteristic: chr_configuration,
      serialCharacteristic: chr_custom_rcv_serial_data,
      simpleCommandCharacteristic: chr_custom_simple_cmd,
      isAT2: gblIsAT2,
      onSerialData: onCliCommandResponse,
      onCleanupError: (message) => log(`> BLE CLI cleanup warning: ${message}`),
    });
    activeBleCliSession = session;

    let res;

    if (gblIsAT2) {
      await session.startConfigurationNotifications();
      log(`> Configuration notifications have been started`);

      // Enable BLE CLI in config_flags

      await chr_configuration.writeValueWithoutResponse(
        Uint8Array.of(abw.WR_READ_CONF, abw.CONFIG_FLAGS),
      );
      res = await session.readConfigurationNotification('Bluetooth CLI config_flags response');
      if ((res.value.getUint8(3) & (1 << 4)) == 0) {
        await chr_configuration.writeValueWithoutResponse(
          Uint8Array.of(
            abw.WR_WRITE_CONF,
            abw.CONFIG_FLAGS,
            res.value.getUint8(2),
            res.value.getUint8(3) | (1 << 4),
            res.value.getUint8(4),
            res.value.getUint8(5),
          ),
        );

        log('> BLE CLI (bit 20) has been enabled in config_flags.');
      } else {
        log('> BLE CLI (bit 20) is already enabled in config_flags.');
      }

      await session.enableCli();
      log('> BLE CLI has been turned on.');

      await session.stopConfigurationNotifications();
      log(`> Configuration notifications have been stopped`);
    } else {
      await session.enableCli();
      log(`> BLE CLI has been enabled for device ${gblDevEUIHex}`);
    }

    await session.startSerialNotifications();
    log(`> Serial Data notifications have been started`);

    // These two lines are needed as a workaround to show the login prompt at start
    await new Promise((r) => setTimeout(r, 300));
    await chr_custom_send_cli_cmd.writeValueWithoutResponse(
      Uint8Array.of(
        13, // '\r'.charCodeAt(0) & 0xff,
        10, // '\n'.charCodeAt(0) & 0xff,
      ),
    );

    log('\r\n'.repeat(80));
    getConnectionStateController().transition(ConnectionState.BLE_CLI, {
      deviceName: gblDevEUIHex,
      family: gblIsAT2 ? 'AT2' : 'AT3',
    });
    command_input.style.display = 'block';
    command_input.value = '';
    command_input.focus();

    command_input.removeEventListener('keypress', onUsbCliCmdKeypressEvent);
    command_input.addEventListener('keypress', onBleCliCmdKeypressEvent);

    stop_cli_button.style.display = 'block';
    stop_cli_button.removeEventListener('click', onUsbStopCliButtonClick);
    stop_cli_button.addEventListener('click', onBleStopCliUiButtonClick);

    loader_div.style.display = 'none';
  } catch (error) {
    await closeBleCliSession(session);
    resetBleCliUi();
    log('Argh! ' + error);
  } finally {
    bleCliStartInProgress = false;
    loader_div.style.display = 'none';
  }
}

export async function onBleStopCliButtonClick() {
  const session = activeBleCliSession;
  const tiltSessionActive = isTiltPolling();

  if (!session && !tiltSessionActive) {
    resetBleCliUi();
    return;
  }

  try {
    loader_div.style.display = 'block';
    log('\r\n'.repeat(3) + 'Stopping the CLI...');

    await stopTiltPolling();

    // Tilt monitoring owns and cleans up its own BLE CLI session. Do not
    // issue the ordinary CLI shutdown writes when only tilt was active.
    if (!session) {
      log(`> Tilt monitoring session has been closed`);
      return;
    }

    await closeBleCliSession(session);
    log(`> BLE CLI resources and device-side state have been closed`);

    const connectionController = getConnectionStateController();
    if (
      connectionController.getSnapshot().state === ConnectionState.BLE_CLI &&
      gblDevice?.gatt?.connected
    ) {
      connectionController.transition(ConnectionState.BLE_CONNECTED, {
        deviceName: gblDevEUIHex,
        family: gblIsAT2 ? 'AT2' : 'AT3',
      });
    }

    resetBleCliUi();

    log(`> CLI has been closed`);
  } catch (error) {
    log('Argh! ' + error);
  } finally {
    await closeBleCliSession(session);
    resetBleCliUi();
    loader_div.style.display = 'none';
  }
}

const onBleStopCliUiButtonClick = createAsyncEventHandler(
  () => runExclusiveBleOperation('stop Bluetooth CLI', onBleStopCliButtonClick),
  (error) => log(`Argh! ${error}`),
);

async function closeActiveBleCliSession() {
  await closeBleCliSession(activeBleCliSession);
}

export function hasActiveBleCliSession() {
  return activeBleCliSession !== null;
}

export async function cleanupBleCliAfterDisconnect() {
  const session = activeBleCliSession;
  // Clear shared ownership immediately so a new connection cannot mistake
  // this disconnected device's session for its own.
  if (activeBleCliSession === session) activeBleCliSession = null;

  try {
    if (session) await session.closeLocalResources();
  } finally {
    resetBleCliUi();
  }
}

async function closeBleCliSession(session) {
  if (!session) return;
  try {
    await session.close();
  } finally {
    // A failed best-effort cleanup must not leave a stale session attached
    // after the GATT connection is closed.
    if (activeBleCliSession === session) activeBleCliSession = null;
  }
}

function resetBleCliUi() {
  command_input.style.display = 'none';
  command_input.value = '';
  command_input.removeEventListener('keypress', onBleCliCmdKeypressEvent);
  stop_cli_button.style.display = 'none';
  stop_cli_button.removeEventListener('click', onBleStopCliUiButtonClick);

  const connectionController = getConnectionStateController();
  if (
    connectionController.getSnapshot().state === ConnectionState.BLE_CLI &&
    gblDevice?.gatt?.connected
  ) {
    connectionController.transition(ConnectionState.BLE_CONNECTED, {
      deviceName: gblDevEUIHex,
      family: gblIsAT2 ? 'AT2' : 'AT3',
    });
  }
}
