import * as abw from './abw.js';
import { log, sleep, setBLESpeed, createStreamFromEvents } from './ble-connection-mgmt.js';
import { getConnectionStateController } from './connection-state.js';
import { isDeviceTimeoutError, withDeviceTimeout } from './device-timeout.js';
import { readFirmwareFileChunks, validateFirmwareFile } from './firmware-file.js';

const AT2_CHUNK_SIZE = 16;
const AT3_CHUNK_SIZE = 128; // 16;//36;
const DFU_NOTIFICATION_SETTLE_MS = 500;
export const DFU_CONTROL_RESPONSE_TIMEOUT_MS = 60_000;

export async function onBleFirmwareUpdateButtonClick(isMcuFwUpdate) {
  let eventReader;
  let chr_custom_mcu_fw_update;
  let notificationsStartAttempted = false;
  let dfuSessionMayBeActive = false;
  let updateSucceeded = false;
  let finalStatus;

  try {
    // if (!gblIsAT2) { log('ALERT: This function is not supported on AT3 yet!'); return; }

    loader_div.style.display = 'block';
    document.querySelectorAll('button').forEach((elem) => {
      elem.disabled = true;
    });

    await setBLESpeed(abw.WR_VERY_FAST_CONN);

    const options = {
      types: [
        {
          description: 'Firmware Files',
          accept: {
            'application/octet-stream': ['.bin', '.sign'],
          },
        },
      ],
    };
    const [fileHandle] = await window.showOpenFilePicker(options);
    const file = await fileHandle.getFile();
    validateFirmwareFile(file);

    chr_custom_mcu_fw_update = abw.services.abeeway_primary.chars.custom_mcu_fw_update.obj;

    const eventStream = createStreamFromEvents(
      chr_custom_mcu_fw_update,
      'characteristicvaluechanged',
    );
    eventReader = eventStream.getReader();

    // Web Bluetooth may partially enable notifications before rejecting.
    // Take ownership before awaiting so the finally block always attempts
    // to stop them again.
    notificationsStartAttempted = true;
    await chr_custom_mcu_fw_update.startNotifications();
    log(`> Firmware Update notifications have been started...`);
    // Some firmware revisions need a short interval after the CCCD write
    // before they can deliver the first DFU notification.
    await sleep(DFU_NOTIFICATION_SETTLE_MS);

    let arrayBuffer;
    let dataView;
    let notif;

    // Get DevEUI

    const devEUI = BigInt('0x' + gblDevEUIHex);

    let crc = 0;

    if (gblIsAT2) {
      // ***************
      // ***** AT2 *****
      // ***************

      // Enable Firmware Update

      arrayBuffer = new ArrayBuffer(9);
      dataView = new DataView(arrayBuffer);
      dataView.setUint8(0, abw.WR_ENABLE_DFU);
      dataView.setBigUint64(1, devEUI);
      await chr_custom_mcu_fw_update.writeValueWithoutResponse(arrayBuffer);
      dfuSessionMayBeActive = true;
      notif = await readFirmwareControlAcknowledgement(eventReader, 'enable firmware update');
      if (
        notif.value.byteLength != 2 ||
        notif.value.getUint8(0) != abw.WR_ENABLE_DFU ||
        notif.value.getUint8(1) != 0
      ) {
        throw Error(
          `Didn't receive proper value notification as response to Enable Firmware Update over BLE: ${getFirmwareStatusDescription(notif.value.getUint8(1), true)}`,
        );
      }

      log(`> Firmware Update over BLE is enabled...`);

      // Begin firmware update

      arrayBuffer = new ArrayBuffer(5);
      dataView = new DataView(arrayBuffer);
      dataView.setUint8(0, abw.WR_START_DFU);
      dataView.setUint32(1, file.size);

      await chr_custom_mcu_fw_update.writeValueWithoutResponse(arrayBuffer);
      notif = await readFirmwareControlAcknowledgement(eventReader, 'start firmware update');
      if (
        notif.value.byteLength != 2 ||
        notif.value.getUint8(0) != abw.WR_START_DFU ||
        notif.value.getUint8(1) != 0
      ) {
        throw Error(
          `AT2 Firmware Update over BLE: ${getFirmwareStatusDescription(notif.value.getUint8(1), true)}`,
        );
      }

      log(`> Firmware Update start message has been sent to the device...`);

      let numOfChunks = Math.ceil(file.size / AT2_CHUNK_SIZE);
      let chunkIndex = 0;

      command_input.style.display = 'block';
      command_input.value = '';

      log(`> Firmware Update in progress...`);

      for await (const { offset, bytes } of readFirmwareFileChunks(file, AT2_CHUNK_SIZE)) {
        crc = crc16(bytes, crc);
        let buf = new ArrayBuffer(4 + bytes.byteLength);
        let view = new Uint8Array(buf);
        view[0] = abw.WR_WRITE_BINARY_DATA;
        view[1] = (offset >> 16) & 0xff;
        view[2] = (offset >> 8) & 0xff;
        view[3] = offset & 0xff;
        view.set(bytes, 4);
        await chr_custom_mcu_fw_update.writeValueWithoutResponse(buf);
        chunkIndex += 1;
        command_input.value = `  FW Chunk: ${chunkIndex} / ${numOfChunks}`;

        // AT2 pipelines one chunk: after sending chunk N, consume the
        // acknowledgement for the preceding packet. The last response is
        // consumed immediately after the loop.
        if (chunkIndex > 1) {
          notif = await readFirmwareAcknowledgement(
            eventReader,
            `firmware chunk ${chunkIndex - 1}`,
          );
          validateFirmwareChunkAcknowledgement(notif.value, true);
        }
      }

      notif = await readFirmwareAcknowledgement(eventReader, 'final AT2 firmware chunk');
      validateFirmwareChunkAcknowledgement(notif.value, true);
    } else {
      // ***************
      // ***** AT3 *****
      // ***************

      // Enable Firmware Update

      arrayBuffer = new ArrayBuffer(10);
      dataView = new DataView(arrayBuffer);
      dataView.setUint8(0, abw.WR_ENABLE_DFU);
      dataView.setBigUint64(1, devEUI);

      // dataView.setUint8(9, abw.FW_TYPE_MCU);
      // dataView.setUint8(9, abw.FW_TYPE_BLE_STACK);
      dataView.setUint8(9, isMcuFwUpdate ? abw.FW_TYPE_MCU : abw.FW_TYPE_BLE_STACK);

      await chr_custom_mcu_fw_update.writeValueWithoutResponse(arrayBuffer);
      dfuSessionMayBeActive = true;
      notif = await readFirmwareControlAcknowledgement(eventReader, 'enable firmware update');
      if (
        notif.value.byteLength != 2 ||
        notif.value.getUint8(0) != abw.WR_ENABLE_DFU ||
        notif.value.getUint8(1) != 0
      ) {
        throw Error(
          `Didn't receive proper value notification as response to Enable Firmware Update over BLE: ${getFirmwareStatusDescription(notif.value.getUint8(1), false)}`,
        );
      }
      await sleep(500);

      log(`> Firmware Update over BLE is enabled...`);

      // Begin firmware update
      arrayBuffer = new ArrayBuffer(5);
      dataView = new DataView(arrayBuffer);
      dataView.setUint8(0, abw.WR_START_DFU);
      dataView.setUint32(1, file.size);

      await chr_custom_mcu_fw_update.writeValueWithoutResponse(arrayBuffer);
      notif = await readFirmwareControlAcknowledgement(eventReader, 'start firmware update');
      if (
        notif.value.byteLength != 2 ||
        notif.value.getUint8(0) != abw.WR_START_DFU ||
        notif.value.getUint8(1) != 0
      ) {
        throw Error(
          `AT3 Firmware Update over BLE: ${getFirmwareStatusDescription(notif.value.getUint8(1), false)}`,
        );
      }
      await sleep(500);

      log(`> Firmware Update start message has been sent to the device...`);

      let numOfChunks = Math.ceil(file.size / AT3_CHUNK_SIZE);
      let chunkIndex = 0;

      command_input.style.display = 'block';
      command_input.value = '';

      log(`> Firmware Update in progress...`);

      for await (const { offset, bytes } of readFirmwareFileChunks(file, AT3_CHUNK_SIZE)) {
        crc = crc16(bytes, crc);
        let buf = new ArrayBuffer(4 + bytes.byteLength);
        let view = new Uint8Array(buf);
        view[0] = abw.WR_WRITE_BINARY_DATA;
        view[1] = (offset >> 16) & 0xff;
        view[2] = (offset >> 8) & 0xff;
        view[3] = offset & 0xff;
        view.set(bytes, 4);
        await chr_custom_mcu_fw_update.writeValueWithoutResponse(buf);
        chunkIndex += 1;
        command_input.value = `  FW Chunk: ${chunkIndex} / ${numOfChunks}`;

        notif = await readFirmwareAcknowledgement(eventReader, `firmware chunk ${chunkIndex}`);
        validateFirmwareChunkAcknowledgement(notif.value, false);
      }
    }

    log(command_input.value);
    command_input.value = '';
    command_input.style.display = 'none';

    // Send CRC

    log(`> Sending CRC`);

    arrayBuffer = new ArrayBuffer(3);
    dataView = new DataView(arrayBuffer);
    dataView.setUint8(0, abw.WR_BINARY_DATA_CRC);
    dataView.setUint16(1, crc);

    await chr_custom_mcu_fw_update.writeValueWithoutResponse(arrayBuffer);
    notif = await readFirmwareControlAcknowledgement(eventReader, 'firmware CRC');
    if (notif.value.byteLength != 2 || notif.value.getUint8(0) != abw.WR_BINARY_DATA_CRC) {
      throw Error(`Error: Invalid response received to Write CRC Request`);
    }
    if (notif.value.getUint8(1) != abw.DFU_OPERATION_SUCCESS) {
      throw Error(
        `Error received as a response to write CRC request: ${getFirmwareStatusDescription(notif.value.getUint8(1), gblIsAT2)}`,
      );
    }

    finalStatus = getFirmwareStatusDescription(notif.value.getUint8(1), gblIsAT2);
    updateSucceeded = true;
  } catch (error) {
    if (isDeviceTimeoutError(error)) {
      log('> Firmware update timed out; closing its Bluetooth notification session.');
    }
    log('Argh! ' + error);
  } finally {
    const { abortSent } = await cleanupFirmwareUpdateResources({
      eventReader,
      characteristic: chr_custom_mcu_fw_update,
      notificationsStartAttempted,
      abortDfu: dfuSessionMayBeActive && !updateSucceeded,
      onError: (message) => log(`> Firmware cleanup warning: ${message}`),
    });
    if (abortSent) log('> Firmware update abort command has been sent to the device.');
    if (notificationsStartAttempted) log(`> Firmware Update notification cleanup completed`);

    command_input.value = '';
    command_input.style.display = 'none';
    document.querySelectorAll('button').forEach((elem) => {
      elem.disabled = false;
    });
    const connectionController = getConnectionStateController();
    const connection = connectionController.getSnapshot();
    connectionController.transition(connection.state, connection);
    loader_div.style.display = 'none';
  }

  if (updateSucceeded) {
    log(`> Firmware Update finished. Status: ${finalStatus}`);
    log(`> Please wait until the device restarts. Don't start any BLE operation before that!`);
    log(`> The restart will take around 1 min.`);
  }
}

export async function cleanupFirmwareUpdateResources({
  eventReader,
  characteristic,
  notificationsStartAttempted,
  abortDfu = false,
  onError = () => {},
}) {
  let abortSent = false;
  if (abortDfu && characteristic) {
    try {
      await withDeviceTimeout(
        characteristic.writeValueWithoutResponse(Uint8Array.of(abw.WR_ABORT_DFU)),
        'Bluetooth firmware abort',
      );
      abortSent = true;
    } catch (error) {
      onError(`could not abort the device DFU session: ${error}`);
    }
  }

  await cancelAndReleaseReader(eventReader, 'notification reader', onError);

  if (notificationsStartAttempted && characteristic) {
    try {
      await characteristic.stopNotifications();
    } catch (error) {
      onError(`could not stop notifications: ${error}`);
    }
  }

  return { abortSent };
}

async function cancelAndReleaseReader(reader, description, onError) {
  if (!reader) return;
  try {
    await reader.cancel();
  } catch (error) {
    onError(`could not cancel the ${description}: ${error}`);
  }
  try {
    reader.releaseLock();
  } catch (error) {
    onError(`could not release the ${description}: ${error}`);
  }
}

function readFirmwareAcknowledgement(reader, operation) {
  return withDeviceTimeout(reader.read(), `Bluetooth firmware acknowledgement: ${operation}`);
}

export function readFirmwareControlAcknowledgement(reader, operation) {
  return withDeviceTimeout(
    reader.read(),
    `Bluetooth firmware acknowledgement: ${operation}`,
    DFU_CONTROL_RESPONSE_TIMEOUT_MS,
  );
}

function validateFirmwareChunkAcknowledgement(value, isAT2) {
  if (value.byteLength !== 5 || value.getUint8(0) !== abw.WR_WRITE_BINARY_DATA) {
    throw Error('Invalid response received for a firmware data chunk.');
  }

  const status = value.getUint8(1);
  const success = isAT2 ? abw.AT2_DFU_OPERATION_SUCCESS : abw.DFU_OPERATION_SUCCESS;
  if (status !== success) {
    throw Error(`Firmware data chunk was rejected: ${getFirmwareStatusDescription(status, isAT2)}`);
  }
}

export function getFirmwareStatusDescription(status, isAT2) {
  const statuses = isAT2 ? abw.AT2_DFU_STATUS_ARRAY : abw.DFU_STATUS_ARRAY;
  return statuses[status] ?? `status ${status}`;
}

// CRC16 XMODEM
function crc16(uint8Array, crc = 0, xorout = 0) {
  for (let i = 0, t; i < uint8Array.byteLength; i++, crc &= 0xffff) {
    t = (crc >> 8) ^ uint8Array[i];
    t ^= t >> 4;
    crc = (crc << 8) ^ (t << 12) ^ (t << 5) ^ t;
  }
  return crc ^ xorout;
}
