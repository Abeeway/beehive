import { log } from '../ble-connection-mgmt.js';

export function setConfigurationBusy(busy) {
  loader_div.style.display = busy ? 'block' : 'none';
  document.querySelectorAll('button').forEach((button) => {
    button.disabled = busy;
  });
}

export async function selectConfigurationFile() {
  const [fileHandle] = await window.showOpenFilePicker({
    types: [{ description: 'Text Files', accept: { 'text/plain': ['.txt'] } }],
  });
  return (await fileHandle.getFile()).text();
}

/** @param {import('./configuration-types.js').ConfigurationExportResult} result */
export function showConfigurationForSaving(result) {
  gblConfig = result.contents;
  const status = document.querySelector('#save_config_status');
  status.textContent = result.complete
    ? `This export contains ${result.exportedCount} parameters.`
    : `Warning: this is a partial export containing ${result.exportedCount} of ${result.expectedCount} expected parameters. Missing parameters may not be supported by this device. Check the logs for the full details. You can still save the available configuration.`;
  status.classList.toggle('configuration-export-warning', !result.complete);
  save_config_button.style.display = 'block';
  document.querySelector('#save-confirm-modal').style.display = 'block';
}

export async function saveExportedConfiguration() {
  document.querySelector('#save-confirm-modal').style.display = 'none';
  if (!gblConfig) return;

  try {
    const date = new Date().toISOString().slice(0, 16);
    const fileHandle = await window.showSaveFilePicker({
      suggestedName: `${gblIsAT2 ? 'AT2' : 'AT3'}_${gblDevEUIHex}_${date}.txt`,
      types: [{ description: 'Abeeway Configuration File', accept: { 'text/plain': ['.txt'] } }],
    });
    const writable = await fileHandle.createWritable();
    await writable.write(new Blob([gblConfig], { type: 'text/plain' }));
    await writable.close();
    log('> The Configuration has been saved');
  } catch (error) {
    log(`Argh! ${error}`);
  } finally {
    gblConfig = '';
  }
}
