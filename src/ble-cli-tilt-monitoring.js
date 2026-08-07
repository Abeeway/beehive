import * as abw from './abw.js';
import {log, streamLog, setBLESpeed} from './ble-connection-mgmt.js';
import { BleTiltSession } from './ble-tilt-session.js';
import { ConnectionState, getConnectionStateController } from './connection-state.js';
import { startTiltPolling, stopTiltPolling } from './tilt-polling.js';
import {
    createDelimitedResponseAccumulator,
    formatTiltAngle,
    parseAccelerationResponse,
} from './tilt-response.js';

// Tilt monitoring through the BLE CLI capability.

// import * as THREE from "three";
const { atan2, sqrt, PI, abs } = Math;

const CLI_PASSWD = '123';
const ANGLE_REQ_CMD_AT2 = 'sys acc show';
const ANGLE_REQ_CMD_AT3 = 'sys acc info';
const LOG_OFF_CMD = 'sys log off';
let tiltMonitoringStartInProgress = false;


// ***********************************************
// *** Functions for angle calculations
// ***********************************************

// Angle variable names:
// -- psi: The angle between the Abeeway Device's -Z Axis and the Geographical North when the pole is in vertical orientation.
// -- phi: The angle between the direction of the pole's lane and the Geographical North.
// -- theta: The angle between the vertical direction and the pole.

const rad2Deg = 180/PI;

// --------------------------------------------------------

export const calculateYTheta = (gVec) => {
    const angle = atan2(
        sqrt(gVec.x**2 + gVec.z**2), gVec.y
    ) 
    return angle * 180/PI
}

export const calculateLocalYPhi = (gVec) => {
    const angle = atan2(gVec.x, gVec.z) 
    return angle * 180/PI
}


// ********************************************************
// Tilt Angle Threshold
const tiltAngleTresholdMultiplier = 3;



// --------------------------------------------------------
// +Z axes rotated in the ZX plane from Z axes towards X axes 

export const calculateTiltZX = (gVec) => {
    if (
        (gVec.x**2 + gVec.z**2) * tiltAngleTresholdMultiplier > gVec.y**2
    ) {
        return atan2(-gVec.x, gVec.z) * rad2Deg;
    } else {
        return undefined;
    }
}

// -Z axes rotated in the ZX plane from -Z axes towards X axes 
export const calculateTiltNZX = (gVec) => {
    if (
        (gVec.x**2 + gVec.z**2) * tiltAngleTresholdMultiplier > gVec.y**2
    ) {
        return atan2(-gVec.x, -gVec.z) * rad2Deg;
    } else {
        return undefined;
    }
}

// Z axes rotated in the ZY plane from Z axes towards Y axes 
export const calculateTiltZY = (gVec) => {
    if (
        (gVec.y**2 + gVec.z**2) * tiltAngleTresholdMultiplier > gVec.x**2
    ) {
        return atan2(-gVec.y, gVec.z) * rad2Deg;
    } else {
        return undefined;
    }
}

// -Z axes rotated in the ZY plane from -Z axes towards Y axes 
export const calculateTiltNZY = (gVec) => {
    if (
        (gVec.y**2 + gVec.z**2) * tiltAngleTresholdMultiplier > gVec.x**2
    ) {
        return atan2(-gVec.y, -gVec.z) * rad2Deg;
    } else {
        return undefined;
    }
}

// --------------------------------------------------------


export const calculateTiltYX = (gVec) => {
    if (
        (gVec.x**2 + gVec.y**2)*tiltAngleTresholdMultiplier > gVec.z**2
    ) {
        return atan2(-gVec.x, gVec.y) * rad2Deg;
    } else {
        return undefined;
    }
}

export const calculateTiltNYX = (gVec) => {
    if (
        (gVec.x**2 + gVec.y**2)*tiltAngleTresholdMultiplier > gVec.z**2
    ) {
        return atan2(-gVec.x, -gVec.y) * rad2Deg;
    } else {
        return undefined;
    }
}

export const calculateTiltYZ = (gVec) => {
    if (
        (gVec.z**2 + gVec.y**2)*tiltAngleTresholdMultiplier > gVec.x**2
    ) {
        return atan2(-gVec.z, gVec.y) * rad2Deg;
    } else {
        return undefined;
    }
}

export const calculateTiltNYZ = (gVec) => {
    if (
        (gVec.z**2 + gVec.y**2)*tiltAngleTresholdMultiplier > gVec.x**2
    ) {
        return atan2(-gVec.z, -gVec.y) * rad2Deg;
    } else {
        return undefined;
    }
}


// --------------------------------------------------------
// X

export const calculateTiltXY = (gVec) => {
    if (
        (gVec.y**2 + gVec.x**2)*tiltAngleTresholdMultiplier > gVec.z**2
    ) {
        return atan2(-gVec.y, gVec.x) * rad2Deg;
    } else {
        return undefined;
    }
}

export const calculateTiltNXY = (gVec) => {
    if (
        (gVec.y**2 + gVec.x**2)*tiltAngleTresholdMultiplier > gVec.z**2
    ) {
        return atan2(-gVec.y, -gVec.x) * rad2Deg;
    } else {
        return undefined;
    }
}

export const calculateTiltXZ = (gVec) => {
    if (
        (gVec.z**2 + gVec.x**2)*tiltAngleTresholdMultiplier > gVec.y**2
    ) {
        return atan2(-gVec.z, gVec.x) * rad2Deg;
    } else {
        return undefined;
    }
}

export const calculateTiltNXZ = (gVec) => {
    if (
        (gVec.z**2 + gVec.x**2)*tiltAngleTresholdMultiplier > gVec.y**2
    ) {
        return atan2(-gVec.z, -gVec.x) * rad2Deg;
    } else {
        return undefined;
    }
}

// --------------------------------------------------------





const cmdResponseAccumulator = createDelimitedResponseAccumulator('OK');

function onSysAccShowCommandResponse(event) {
    
    let resTextChunk = new TextDecoder("ascii").decode(event.target.value);
    streamLog(resTextChunk);

    const resText = cmdResponseAccumulator.push(resTextChunk);
    if (resText === null) { return }

    // console.log(resText);

    const vec = parseAccelerationResponse(resText);
    if (!vec) { return }

    let largestComponent;
    if ((abs(vec.x) > abs(vec.y))) {
        if ((abs(vec.z) > abs(vec.x))) {
            if (vec.z > 0) {
                largestComponent = 'z';
            } else {
                largestComponent = 'nz';
            }
        } else {
            if (vec.x > 0) {
                largestComponent = 'x';
            } else {
                largestComponent = 'nx';
            }
        }
    } else {
        if ((abs(vec.z) > abs(vec.y))) {
            if (vec.z > 0) {
                largestComponent = 'z';
            } else {
                largestComponent = 'nz';
            }
        } else {
            if (vec.y > 0) {
                largestComponent = 'y';
            } else {
                largestComponent = 'ny';
            }
        }
    }

    let anglesHTML = '';
    switch (largestComponent) {

        case 'x': {
            const xy = formatTiltAngle(calculateTiltXY(vec));
            const xz = formatTiltAngle(calculateTiltXZ(vec));
            // const anglesX = ` X↷Y: ${xy} X↷Z: ${xz}`;
            anglesHTML = `tilt Y<sub>x</sub>: ${xy} tilt Z<sub>x</sub>: ${xz}`;

            break;
        }

        case 'y': {
            const yx = formatTiltAngle(calculateTiltYX(vec));
            const yz = formatTiltAngle(calculateTiltYZ(vec));
            // const anglesY = ` Y↷X: ${yx} Y↷Z: ${yz}`;
            anglesHTML = `tilt Z<sub>y</sub>: ${yz} tilt X<sub>y</sub>: ${yx}`;

            break;
        }

        case 'z': {
            const zx = formatTiltAngle(calculateTiltZX(vec));
            const zy = formatTiltAngle(calculateTiltZY(vec));
            // const anglesZ = ` Z↷X: ${zx} Z↷Y: ${zy}`;
            anglesHTML = `tilt X<sub>z</sub>: ${zx} tilt Y<sub>z</sub>: ${zy}`;

            break;
        }

        case 'nx': {
            const nxy = formatTiltAngle(calculateTiltNXY(vec));
            const nxz = formatTiltAngle(calculateTiltNXZ(vec));
            // const anglesNX = `-X↷Y: ${nxy} -X↷Z: ${nxz}`;
            anglesHTML = `tilt Z<sub>-x</sub>: ${nxz} tilt Y<sub>-x</sub>: ${nxy}`;

            break;
        }

        case 'ny': {
            const nyx = formatTiltAngle(calculateTiltNYX(vec));
            const nyz = formatTiltAngle(calculateTiltNYZ(vec));
            // const anglesNY = `-Y↷X: ${nyx} -Y↷Z: ${nyz}`;
            anglesHTML = `tilt X<sub>-y</sub>: ${nyx} tilt Z<sub>-y</sub>: ${nyz}`;    

            break;
        }

        case 'nz': {
            const nzx = formatTiltAngle(calculateTiltNZX(vec));
            const nzy = formatTiltAngle(calculateTiltNZY(vec));
            // const anglesNZ = `-Z↷X: ${nzx} -Z↷Y: ${nzy}`;
            anglesHTML = `tilt Y<sub>-z</sub>: ${nzy} tilt X<sub>-z</sub>: ${nzx}`;

            break;
        }

    }

    // let angles = `[${vec.x}, ${vec.y}, ${vec.z}]<br/>`
    // let angles = `${anglesZ}        ${anglesNZ}<br/>${anglesY}        ${anglesNY}<br/>${anglesX}        ${anglesNX}`;

    // log(angles);
    tilt_angles_div.innerHTML = anglesHTML;
    tilt_angles_img.src = `./images/${largestComponent}1.png`;

} 


export async function onTiltMonitoringButtonClick() {
    if (tiltMonitoringStartInProgress) {
        log('Tilt monitoring startup is already in progress.');
        return;
    }
    tiltMonitoringStartInProgress = true;

    let session;
    let cleanedUp = false;

    const cleanup = async () => {
        if (cleanedUp) return;
        cleanedUp = true;
        cmdResponseAccumulator.reset();

        if (session) await session.close();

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
    };

    try {

        await stopTiltPolling();

        // if (!gblIsAT2) { log('ALERT: This function is not supported on AT3 yet!'); return; }

        loader_div.style.display = 'block';
        await setBLESpeed(abw.WR_VERY_FAST_CONN);

        const chr_configuration = abw.services.abeeway_primary.chars.configuration.obj;
        const chr_custom_simple_cmd = abw.services.abeeway_primary.chars.custom_simple_cmd.obj;
        const chr_custom_send_cli_cmd = abw.services.abeeway_primary.chars.custom_send_cli_cmd.obj;
        const chr_custom_rcv_serial_data = abw.services.abeeway_primary.chars.custom_rcv_serial_data.obj;

        session = new BleTiltSession({
            configurationCharacteristic: chr_configuration,
            serialCharacteristic: chr_custom_rcv_serial_data,
            simpleCommandCharacteristic: chr_custom_simple_cmd,
            isAT2: gblIsAT2,
            onSerialData: onSysAccShowCommandResponse,
            onCleanupError: (message) => log(`> Tilt cleanup warning: ${message}`),
        });


        log(`Starting the CLI...`);

        await session.startConfigurationNotifications();
        log(`> Configuration notifications have been started`);

        let res;

        if (gblIsAT2) {

            // Enable BLE CLI in config_flags

            await chr_configuration.writeValueWithoutResponse(Uint8Array.of(
                abw.WR_READ_CONF, 
                abw.CONFIG_FLAGS,
            ));
            res = await session.readConfigurationNotification();
            if ((res.value.getUint8(3) & 1<<4)==0) {

                await chr_configuration.writeValueWithoutResponse(Uint8Array.of(
                    abw.WR_WRITE_CONF, 
                    abw.CONFIG_FLAGS,
                    res.value.getUint8(2), 
                    res.value.getUint8(3) | 1<<4, 
                    res.value.getUint8(4), 
                    res.value.getUint8(5)
                ));
                // res = await confEventReader.read();

                log("> BLE CLI (bit 20) has been enabled in config_flags.");

            } else {
                log("> BLE CLI (bit 20) is already enabled in config_flags.");
            }

        }

        await session.enableCli();
        log(gblIsAT2
            ? '> BLE CLI has been turned on.'
            : `> BLE CLI has been enabled for device ${gblDevEUIHex}`);

        await session.startSerialNotifications();
        log(`> Serial Data notifications have been started`);

        // These two lines are needed as a workaround to show the login prompt at start
        await new Promise(r => setTimeout(r, 300));
        await chr_custom_send_cli_cmd.writeValueWithoutResponse(Uint8Array.of(
            13, // '\r'.charCodeAt(0) & 0xff,
            10, // '\n'.charCodeAt(0) & 0xff,
        ));

        const encoder = new TextEncoder("ascii");

        await chr_custom_send_cli_cmd.writeValueWithoutResponse(encoder.encode( CLI_PASSWD + "\r\n" ));
        await chr_custom_send_cli_cmd.writeValueWithoutResponse(encoder.encode( LOG_OFF_CMD + "\r\n" ));

        const angleReqCmd = encoder.encode( 
            (gblIsAT2 ? ANGLE_REQ_CMD_AT2 : ANGLE_REQ_CMD_AT3) + "\r\n"
        );

        tilt_monitoring_modal.style.display = "block";
        getConnectionStateController().transition(ConnectionState.BLE_CLI, {
            deviceName: gblDevEUIHex,
            family: gblIsAT2 ? 'AT2' : 'AT3',
        });
        loader_div.style.display = 'none';

        await startTiltPolling({
            request: () => chr_custom_send_cli_cmd.writeValueWithoutResponse(angleReqCmd),
            cleanup,
            onError: (error) => {
                log(`Argh! Tilt monitoring stopped: ${error}`);
                tilt_monitoring_modal.style.display = 'none';
                loader_div.style.display = 'none';
            },
        });

    } catch(error) {
        await stopTiltPolling().catch(() => {});
        await cleanup();
        log('Argh! ' + error);
    } finally {
        tiltMonitoringStartInProgress = false;
        loader_div.style.display = 'none';
    }

}
