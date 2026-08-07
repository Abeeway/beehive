import { createAsyncEventHandler } from './async-event-handler.js';
import { hasWebSerial } from './browser-capabilities.js';
import { log, streamLog } from './ble-connection-mgmt.js';
import { addToCmdHistory, onBleCliCmdKeypressEvent, onBleStopCliButtonClick } from './ble-cli.js';
import { ConnectionState, getConnectionStateController } from './connection-state.js';
import { isDeviceTimeoutError, withDeviceTimeout } from './device-timeout.js';
import { formatSerialConnectionError } from './serial-errors.js';
import {
    LOGIN_PROMPT,
    STARTUP_PROMPT,
    SUPER_PROMPT,
    USER_PROMPT,
    extractCliCommandResponse,
    findCliPrompt,
} from './serial-command-framing.js';
import { createSerialReadLoopController } from './serial-read-loop.js';
import {
    settleSerialStreamCompletion,
    startUsbCliTransaction,
} from './usb-cli-lifecycle.js';
import { readUsbDevEui } from './usb-device-identity.js';


let port, readableStreamClosed;
let connectionInProgress = false;
let disconnectionPromise = null;
let serialInputBuffer = '';

export let writer, reader;

const serialReadLoop = createSerialReadLoopController({
    read: async () => {
        if (serialInputBuffer) {
            const value = serialInputBuffer;
            serialInputBuffer = '';
            return { value, done: false };
        }
        if (!reader) return { done: true };
        return reader.read();
    },
    wake: async () => {
        if (writer) await writer.write(new TextEncoder().encode('\r\n'));
    },
    cancel: async () => {
        if (reader) await reader.cancel().catch(() => {});
    },
    onData: (value) => streamLog(value, false),
    onError: (error) => console.error('Read error:', error),
    onClose: () => log('\nCLI read loop ended'),
    onTerminated: (details) => {
        if (!details.expected) handleUnexpectedReadLoopTermination(details);
    },
    isStopBoundary: (response) => detectCliPrompt(response) !== undefined,
    stopOperation: 'USB CLI prompt while stopping the terminal',
});

const handleUnexpectedDisconnect = createAsyncEventHandler(
    () => teardownUsbConnection(true),
    (error) => recoverUnexpectedUsbTeardown('physical disconnect', error),
);

const handleUnexpectedReadLoopTermination = createAsyncEventHandler(
    async ({ error }) => {
        log(error
            ? `USB CLI read loop failed: ${error}`
            : 'USB CLI read stream closed unexpectedly.');
        await teardownUsbConnection(true);
    },
    (error) => recoverUnexpectedUsbTeardown('read-loop termination', error),
);

function recoverUnexpectedUsbTeardown(context, error) {
    log(`USB cleanup failed after unexpected ${context}: ${error}`);
    // A failed USB stream cannot be reused. Drop stale references even if one
    // of the normal teardown steps failed.
    port = null;
    reader = null;
    writer = null;
    readableStreamClosed = null;
    serialInputBuffer = '';
    resetUI();
}


export async function onUsbConnectDeviceButtonClick() {

    if (hasWebSerial(navigator)) {
        if (connectionInProgress) {
            log('A USB connection attempt is already in progress.');
            return;
        }
        connectionInProgress = true;
        serialInputBuffer = '';
        getConnectionStateController().transition(ConnectionState.USB_CONNECTING);
        try {
            
            // if (writer && writer) {

            // } else {           
                port = await navigator.serial.requestPort();
                const portInfo = port.getInfo();
                log(`Opening USB serial port (VID: ${formatUsbId(portInfo.usbVendorId)}, PID: ${formatUsbId(portInfo.usbProductId)})...`);
                await port.open({ baudRate: 57600 });
                port.addEventListener('disconnect', handleUnexpectedDisconnect);

                const textDecoder = new TextDecoderStream();
                // Observe pipe failures immediately. Waiting to attach a catch
                // during teardown allows Chrome to report an early rejection
                // as `Uncaught (in promise) undefined`.
                readableStreamClosed = settleSerialStreamCompletion(
                    port.readable.pipeTo(textDecoder.writable),
                );
                reader = textDecoder.readable.getReader();
                writer = port.writable.getWriter();
            // }

            await makeSureLoggedIn();
            gblDevEUIHex = await getDevEUI();
            gblIsAT2 = await isAT2();

            getConnectionStateController().transition(ConnectionState.USB_CONNECTED, {
                deviceName: gblDevEUIHex,
                family: gblIsAT2 ? 'AT2' : 'AT3',
            });

        } catch (e) {
            log(formatSerialConnectionError(e));
            await cleanupFailedConnection();
            resetUI();
        } finally {
            connectionInProgress = false;
        }
    } else {
        log('Web Serial API not supported.');
    }

}

function formatUsbId(id) {
    return id === undefined ? 'unknown' : `0x${id.toString(16).padStart(4, '0')}`;
}

async function cleanupFailedConnection() {
    port?.removeEventListener('disconnect', handleUnexpectedDisconnect);
    if (reader) {
        await reader.cancel().catch(() => {});
        await readableStreamClosed;
        try { reader.releaseLock(); } catch { /* The stream may already be closed. */ }
    }
    if (writer) {
        try { writer.releaseLock(); } catch { /* The stream may already be closed. */ }
    }
    reader = null;
    writer = null;
    readableStreamClosed = null;
    serialInputBuffer = '';
    if (port?.readable || port?.writable) await port.close().catch(() => {});
    port = null;
}

export async function onUsbDisconnectDeviceButtonClick() {
    await handleDisconnect();
}

async function handleDisconnect() {
    await teardownUsbConnection(false);
}

function teardownUsbConnection(unexpected) {
    if (disconnectionPromise) return disconnectionPromise;

    disconnectionPromise = performUsbTeardown(unexpected).finally(() => {
        disconnectionPromise = null;
    });
    return disconnectionPromise;
}

async function performUsbTeardown(unexpected) {
    const closingPort = port;

    if (!closingPort) {
        serialInputBuffer = '';
        resetUI();
        return;
    }

    closingPort.removeEventListener('disconnect', handleUnexpectedDisconnect);
    if (unexpected) log('\nUnexpected disconnect of USB Device');

    await serialReadLoop.stop({ cancelPendingRead: true });
    if (reader) await reader.cancel().catch(() => {});
    await readableStreamClosed;
    readableStreamClosed = null;
    serialInputBuffer = '';

    if (reader) {
        try { reader.releaseLock(); } catch { /* The stream may already be closed. */ }
    }
    if (writer) {
        try { writer.releaseLock(); } catch { /* The stream may already be closed. */ }
    }
    reader = null;
    writer = null;

    // Chrome sets readable and writable to null after a physical disconnect.
    // Calling close() in that state throws InvalidStateError.
    if (closingPort.readable || closingPort.writable) {
        await closingPort.close().catch(error => {
            if (error?.name !== 'InvalidStateError') throw error;
        });
    }
    if (port === closingPort) port = null;

    log('\nUSB Port Closed');
    resetUI();
}

function resetUI() {

    command_input.style.display = "none";
    command_input.value = "";
    command_input.removeEventListener('keypress', onUsbCliCmdKeypressEvent);
    stop_cli_button.style.display = "none";
    stop_cli_button.removeEventListener('click', onUsbStopCliButtonClick);

    getConnectionStateController().transition(ConnectionState.IDLE);

}


export async function readLoop() {
    return serialReadLoop.start();
}

export function startReadLoop() {
    return serialReadLoop.start();
}

export async function stopReadLoop() {
    await serialReadLoop.stop();
}

export async function onUsbStartCliButtonClick() {
    await startUsbCliTransaction({
        initialWrite: async () => {
            if (!writer) throw new Error('USB serial writer is not available');
            await writer.write(new TextEncoder().encode('\r\n'));
        },
        commit: () => {
            showUsbCliControls();
            log("\r\n".repeat(80));
            getConnectionStateController().transition(ConnectionState.USB_CLI, {
                deviceName: gblDevEUIHex,
                family: gblIsAT2 ? 'AT2' : 'AT3',
            });
            log('Starting CLI read loop');
            // Start the long-running operation last so every synchronous
            // commit step that can fail is covered by rollback first.
            startReadLoop();
        },
        rollback: rollbackUsbCliStartup,
        onRollbackError: (error) => log(`USB CLI rollback failed: ${error}`),
    });
}


export async function onUsbStopCliButtonClick() {

    // alert('stop cli');

    hideUsbCliControls();
    try {
        await stopReadLoop();
    } catch (error) {
        log(`USB CLI could not stop cleanly: ${error}`);
        await teardownUsbConnection(false).catch((teardownError) => {
            log(`USB cleanup failed: ${teardownError}`);
        });
        return;
    }

    const connectionController = getConnectionStateController();
    if (connectionController.getSnapshot().state === ConnectionState.USB_CLI && port) {
        connectionController.transition(ConnectionState.USB_CONNECTED, {
            deviceName: gblDevEUIHex,
            family: gblIsAT2 ? 'AT2' : 'AT3',
        });
    }

}

function showUsbCliControls() {
    command_input.removeEventListener('keypress', onBleCliCmdKeypressEvent);
    command_input.addEventListener('keypress', onUsbCliCmdKeypressEvent);
    command_input.style.display = "block";
    command_input.focus();

    stop_cli_button.removeEventListener('click', onBleStopCliButtonClick);
    stop_cli_button.addEventListener('click', onUsbStopCliButtonClick);
    stop_cli_button.style.display = "block";
}

function hideUsbCliControls() {
    command_input.style.display = "none";
    command_input.value = "";
    command_input.removeEventListener('keypress', onUsbCliCmdKeypressEvent);
    stop_cli_button.style.display = "none";
    stop_cli_button.removeEventListener('click', onUsbStopCliButtonClick);
}

async function rollbackUsbCliStartup() {
    hideUsbCliControls();

    const connectionController = getConnectionStateController();
    if (connectionController.getSnapshot().state === ConnectionState.USB_CLI && port) {
        connectionController.transition(ConnectionState.USB_CONNECTED, {
            deviceName: gblDevEUIHex,
            family: gblIsAT2 ? 'AT2' : 'AT3',
        });
    }
}

export async function onUsbCliCmdKeypressEvent(e) {
    if (e.key !== 'Enter') { return }
    try {
        const cmd = command_input.value;
        command_input.value = "";
        addToCmdHistory(cmd);
        log(cmd);
        await writer.write(new TextEncoder().encode(cmd + '\r\n'));
    } catch (e) {
        log(`USB Send Error: ${e}`);
    }
}


export const LOGIN_PROMPT_REGEX = /login.*:/;
export { LOGIN_PROMPT, STARTUP_PROMPT, USER_PROMPT, SUPER_PROMPT };

export function detectCliPrompt(response) {
    return findCliPrompt(response)?.currentPrompt;
}

export async function executeCmdGetResponse(cmd, { requireCommandEcho = cmd.length > 0 } = {}) {

    await writer.write(new TextEncoder().encode(cmd + '\r\n'));

    const activeReader = reader;
    if (!activeReader) throw new Error('USB serial reader is not available');

    try {
        return await withDeviceTimeout(
            readUntilCliPrompt(activeReader, cmd, requireCommandEcho),
            `USB CLI response to ${cmd ? `'${cmd}'` : 'the prompt request'}`,
        );
    } catch (error) {
        if (isDeviceTimeoutError(error)) await teardownUsbConnection(false);
        throw error;
    }
}

async function readUntilCliPrompt(activeReader, command, requireCommandEcho) {
    let response = serialInputBuffer;
    serialInputBuffer = '';

    while (true) {
        const framedResponse = extractCliCommandResponse(response, {
            command,
            requireCommandEcho,
        });
        if (framedResponse) {
            serialInputBuffer = framedResponse.remainder;
            return {
                response: framedResponse.response,
                current_prompt: framedResponse.currentPrompt,
            };
        }

        const res = await activeReader.read();
        if (res.done) {
            throw Error('Read Stream is closed');
        }
        response += res.value;
    }
}

export async function makeSureLoggedIn() {
    let { current_prompt } = await executeCmdGetResponse('');
    while (current_prompt == LOGIN_PROMPT) {
        const passwd = prompt("Please enter the CLI PIN code", "123");
        ( { current_prompt } = await executeCmdGetResponse(passwd, { requireCommandEcho: false }) );
        if (current_prompt == LOGIN_PROMPT) {
            log('Invalid password');
        }
    }
    if ( (current_prompt == USER_PROMPT) || (current_prompt == SUPER_PROMPT) ) {
        usb_import_config_button.style.display = 'inline-block';
        usb_export_config_button.style.display = 'inline-block';
    } else {
        usb_import_config_button.style.display = 'none';
        usb_export_config_button.style.display = 'none'; 
    }
}

async function getDevEUI() {
    return readUsbDevEui(executeCmdGetResponse, {
        onRejectedResponse: ({ command, response }) => {
            console.warn(
                `Rejected USB identity response for "${command}" (${response.length} characters): ${JSON.stringify(response)}`,
            );
        },
    });
}

async function isAT2() {
    const cmd = 'sys info';
    const { response } = await executeCmdGetResponse(cmd);

    return response.includes('AT2');
}
