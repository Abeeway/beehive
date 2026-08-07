import * as abw from './abw.js';
import {
    cleanupBleCliAfterDisconnect,
    hasActiveBleCliSession,
    onBleStopCliButtonClick,
} from './ble-cli.js';
import { disconnectGattDevice } from './bluetooth-disconnect.js';
import { canForgetBluetoothDevice } from './browser-capabilities.js';
import { ConnectionState, getConnectionStateController } from './connection-state.js';
import { isTiltPolling, stopTiltPolling } from './tilt-polling.js';

// Web Bluetooth connection lifecycle and shared terminal logging.

export function log(line) {
    log_div.append(line + '\n');
    log_div.scrollTop = log_div.scrollHeight;
}

export function streamLog(text) {
    log_div.append(text);
    log_div.scrollTop = log_div.scrollHeight;
}

// function log(message) {
//     const messageSpan = document.createElement('span');
//     messageSpan.textContent = message;
//     log_div.appendChild(messageSpan);
// }


export function clearLog() {
    log_div.textContent = '';
}

export async function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)) };


export async function onRequestBluetoothDeviceButtonClick() {
    try {

        loader_div.style.display = 'block';

        log('Requesting permission for the browser to access a Bluetooth device...');

        const options = {
            filters: [
                { namePrefix: 'AB' },
            ],
            optionalServices: [
                abw.services.abeeway_primary.uuid,
                abw.services.device_information.uuid,
                abw.services.tx_power.uuid,
                abw.services.battery.uuid,
                abw.services.environmental_sensing.uuid,
                abw.services.environmental_sensing.uuid,
                abw.services.immediate_alert.uuid,
            ],
        };

        gblDevice = await navigator.bluetooth.requestDevice(options);

        gblDevice.addEventListener('gattserverdisconnected', onDisconnected);
        getConnectionStateController().transition(ConnectionState.BLE_SELECTED, {
            deviceName: gblDevice.name,
        });

        command_input.style.display = "none";
        stop_cli_button.style.display = "none";
        
       

        log(`> New device has been added to the permitted device list of your browser:  ${gblDevice.name}`);

        await onConnectBluetoothDeviceButtonClick();

        loader_div.style.display = 'none';

    }
    catch(error) {
        log('Argh! ' + error);
        loader_div.style.display = 'none';
    }
}

export async function onForgetBluetoothDeviceButtonClick() {
    const device = gblDevice;
    let permissionRevoked = false;

    try {

        loader_div.style.display = 'block';
        log(`Forgetting ${device.name} Bluetooth device...`);

        await onDisconnectBluetoothDeviceButtonClick();
        if (device.gatt.connected) throw new Error('The Bluetooth device is still connected.');

        if (canForgetBluetoothDevice(device)) {
            try {
                await device.forget();
                permissionRevoked = true;
            } catch (error) {
                log(`> The browser could not revoke Bluetooth permission: ${error}`);
            }
        }

        if (permissionRevoked) {
            log('> Bluetooth device has been forgotten.');
        } else {
            log('> The device has been removed from the App.');
            log('> This browser does not support forgetting Bluetooth permission; remove it manually in the browser site settings if needed.');
        }
        loader_div.style.display = 'none';

    }
    catch(error) {
        log('Argh! ' + error);
        if (device?.gatt?.connected) {
            log('> The device remains selected so you can retry disconnecting it.');
        }
    } finally {
        if (device?.gatt?.connected) {
            getConnectionStateController().transition(ConnectionState.BLE_CONNECTED, {
                deviceName: gblDevEUIHex || device.name,
                family: gblIsAT2 ? 'AT2' : 'AT3',
            });
        } else {
            if (gblDevice === device) gblDevice = null;
            gblIsAT2 = false;
            gblDevEUIHex = '';
            getConnectionStateController().transition(ConnectionState.IDLE);
        }
        loader_div.style.display = 'none';
    }
}

export async function onConnectBluetoothDeviceButtonClick() {

    try {

        loader_div.style.display = 'block';
        getConnectionStateController().transition(ConnectionState.BLE_CONNECTING, {
            deviceName: gblDevice.name,
        });
        log(`Connecting device ${gblDevice.name}...`);
        log('...it may take a while');
        log('...you can speed-up the process by restarting the Smart Badge or applying the magnet on the Compact Tracker');
        let server = await gblDevice.gatt.connect();

        if (server.connected) {

            log(`> Device ${gblDevice.name} has been connected`);


            // Find services

            log(`Looking for services and characteristics on device ${gblDevice.name}...`);
            await abw.findServices(server);
            log('> All services and characteristics have been found');


            await setBLESpeed(abw.WR_VERY_FAST_CONN);


            // Detect HW Family

            if (gblDevice.name.substring(0,3) == 'ABW') {

                const decoder = new TextDecoder('utf-8');
                const chr = abw.services.device_information.chars;
                const software_revision = await chr.software_revision.obj.readValue();
                gblIsAT2 = decoder.decode(software_revision).substring(0, 1) == '2';
                log('> Detected Hardware Family: ' + (gblIsAT2 ? 'AT2' : 'AT3') );

                // gblIsAT2 = true;
                // log('> Detected Hardware Family: AT2');
                // connection_status_span.textContent = `- Connected (AT2)`;

            } else {
                gblIsAT2 = false;
                log('> Detected Hardware Family: AT3');
            }

            // Detect DevEUI

            if (gblIsAT2) {
                gblDevEUIHex = abw.DEV_EUI_PREFIX_AT2 + gblDevice.name.substring(3);
            } else {
                gblDevEUIHex = abw.DEV_EUI_PREFIX_AT3 + gblDevice.name.substring(2);
            }
            log('> Detected DevEUI: ' + gblDevEUIHex);
            getConnectionStateController().transition(ConnectionState.BLE_CONNECTED, {
                deviceName: gblDevEUIHex,
                family: gblIsAT2 ? 'AT2' : 'AT3',
            });

            if (gblIsAT2) {

                // Chhange the BLE Advertisement duration to 1800s!
                
                const buffer = new ArrayBuffer(6);
                const view = new DataView(buffer);
                view.setUint8(0, abw.WR_WRITE_CONF);
                view.setUint8(1, 111);   // ble_cnx_adv_duration             
                view.setInt32(2, 1800);  // 30 min

                const chr_configuration = abw.services.abeeway_primary.chars.configuration.obj;

                await chr_configuration.writeValueWithoutResponse(buffer);
                log('> The BLE Advertisement duration has been changed to 1800s!')

            } 

            log(abw.CONNECTION_ALERT);
       
        } else {

            gblIsAT2 = false;
            gblDevEUIHex = '';

            getConnectionStateController().transition(ConnectionState.BLE_SELECTED, {
                deviceName: gblDevice?.name ?? '',
            });
            command_input.style.display = "none";
            stop_cli_button.style.display = "none";

            log(`> Device ${gblDevice.name} couldn't be connected`);

        }

        loader_div.style.display = 'none';

    }
    catch(error) {
        log('Argh! ' + error);
        log('Plese try to connect again!');
        if (gblDevice?.gatt?.connected) gblDevice.gatt.disconnect();
        if (gblDevice) {
            getConnectionStateController().transition(ConnectionState.BLE_SELECTED, {
                deviceName: gblDevice.name,
            });
        } else {
            getConnectionStateController().transition(ConnectionState.IDLE);
        }
        loader_div.style.display = 'none';
    }

}

function showDisconnectedState(device) {
    void stopTiltPolling().catch((error) => {
        log(`> Failed to clean up tilt monitoring: ${error}`);
    });
    void cleanupBleCliAfterDisconnect().catch((error) => {
        log(`> Failed to release BLE CLI resources after disconnect: ${error}`);
    });

    gblIsAT2 = false;
    gblDevEUIHex = '';

    getConnectionStateController().transition(ConnectionState.BLE_SELECTED, {
        deviceName: device?.name ?? '',
    });

    command_input.style.display = "none";
    stop_cli_button.style.display = "none";
    loader_div.style.display = 'none';

    tilt_monitoring_modal.style.display = 'none';

}

function onDisconnected(event) {
    const disconnectedDevice = event.target;

    // A delayed event from a device that has already been forgotten must not
    // restore stale device information in the UI.
    if (!gblDevice || disconnectedDevice !== gblDevice) return;

    showDisconnectedState(disconnectedDevice);
    log(`EVENT: Device ${disconnectedDevice.name} has been disconnected`);

}

export async function onDisconnectBluetoothDeviceButtonClick() {
    const device = gblDevice;
    if (!device?.gatt?.connected) {
        showDisconnectedState(device);
        return;
    }

    try {
        getConnectionStateController().transition(ConnectionState.BLE_DISCONNECTING, {
            deviceName: device.name,
        });

        loader_div.style.display = 'block';
        log(`Disconnecting device ${device.name}...`);
        await disconnectGattDevice(device, {
            beforeDisconnect: async () => {
                if (hasActiveBleCliSession() || isTiltPolling()) {
                    await onBleStopCliButtonClick();
                }
            },
            onBeforeDisconnectError: (error) => {
                log(`> BLE session cleanup warning: ${error}`);
            },
        });
        showDisconnectedState(device);

    } catch(error) {
        if (device.gatt.connected) {
            getConnectionStateController().transition(ConnectionState.BLE_CONNECTED, {
                deviceName: gblDevEUIHex || device.name,
                family: gblIsAT2 ? 'AT2' : 'AT3',
            });
        } else {
            showDisconnectedState(device);
        }
        throw error;
    } finally {
        loader_div.style.display = 'none';
    }

}

export async function onRefreshConnectionStatusButtonClick() {

    try {

        loader_div.style.display = 'block';

        log(`Updating connection status of device ${gblDevice.name}...`);


        if (gblDevice.gatt.connected) {


            await setBLESpeed(abw.WR_VERY_FAST_CONN);
            

            // Detect HW Family

            const decoder = new TextDecoder('utf-8');
            const chr = abw.services.device_information.chars;
            const software_revision = await chr.software_revision.obj.readValue();
            gblIsAT2 = decoder.decode(software_revision).substring(0, 1) == '2';
            log('> Detected Hardware Family: ' + (gblIsAT2 ? 'AT2' : 'AT3') );

            if (gblDevice.name.substring(0,3) == 'ABW') {

                const decoder = new TextDecoder('utf-8');
                const chr = abw.services.device_information.chars;
                const software_revision = await chr.software_revision.obj.readValue();
                gblIsAT2 = decoder.decode(software_revision).substring(0, 1) == '2';
                log('> Detected Hardware Family: ' + (gblIsAT2 ? 'AT2' : 'AT3') );
                
                // gblIsAT2 = true;
                // log('> Detected Hardware Family: AT2');
                // connection_status_span.textContent = `- Connected (AT2)`;

            } else {
                gblIsAT2 = false;
                log('> Detected Hardware Family: AT3');
            }


            // Detect DevEUI

            if (gblIsAT2) {
                gblDevEUIHex = abw.DEV_EUI_PREFIX_AT2 + gblDevice.name.substring(3);
            } else {
                gblDevEUIHex = abw.DEV_EUI_PREFIX_AT3 + gblDevice.name.substring(2);
            }
            log('> Detected DevEUI: ' + gblDevEUIHex);
            getConnectionStateController().transition(ConnectionState.BLE_CONNECTED, {
                deviceName: gblDevEUIHex,
                family: gblIsAT2 ? 'AT2' : 'AT3',
            });

            log(`> Device ${gblDevice.name} is connected`);
        
        } else {

            gblIsAT2 = false;
            gblDevEUIHex = '';

            getConnectionStateController().transition(ConnectionState.BLE_SELECTED, {
                deviceName: gblDevice?.name ?? '',
            });
            command_input.style.display = "none";
            stop_cli_button.style.display = "none";

            log(`> Device ${gblDevice.name} is not connected`);

        }

        loader_div.style.display = 'none';

    } catch(error) {
        log('Argh! ' + error);
        loader_div.style.display = 'none';
    }

}

export async function setBLESpeed(speed) {

    let speedText;
    switch (speed) {
        case abw.WR_VERY_FAST_CONN:
            speedText = 'Very Fast';
            break;
        case abw.WR_FAST_CONN:
            speedText = 'Fast';
            break;
        case abw.WR_SLOW_CONN:
            speedText = 'Slow';
            break;
    }

    log(`Setting BLE Speed to ${speedText} for device ${gblDevEUIHex}...`);

    const chr_custom_simple_cmd = abw.services.abeeway_primary.chars.custom_simple_cmd.obj;
    await chr_custom_simple_cmd.writeValue(Uint8Array.of(speed));
    const res = await chr_custom_simple_cmd.readValue();
    if (res.getUint8(0)== speed) {
        log(`> The BLE Speed has been set to ${speedText} for device ${gblDevEUIHex}`);
    } else {
        log(`> Failed to set BLE Speed to ${speedText} for device ${gblDevEUIHex}`);
    }

}

export function createStreamFromEvents(target, eventName) {
    let listener;
    return new ReadableStream({
        start(controller) {
            listener = (event) => {
                controller.enqueue(event.target.value);
            };
            target.addEventListener(eventName, listener);
        },
        cancel() {
            target.removeEventListener(eventName, listener);
            console.log(`The Event Stream of '${eventName}' events has been canceled`);
        },
    });
}
