import * as abw from './abw.js';
import { BluetoothConfigurationService } from './configuration/bluetooth-configuration-service.js';
import { importConfiguration } from './configuration/configuration-workflows.js';
import { selectConfigurationFile, setConfigurationBusy } from './configuration/configuration-ui.js';
import { log, setBLESpeed } from './ble-connection-mgmt.js';

export async function onBleImportConfigButtonClick() {
  setConfigurationBusy(true);
  try {
    await setBLESpeed(abw.WR_VERY_FAST_CONN);
    const contents = await selectConfigurationFile();
    const service = new BluetoothConfigurationService({
      configurationCharacteristic: abw.services.abeeway_primary.chars.configuration.obj,
      saveCharacteristic: abw.services.abeeway_primary.chars.custom_simple_cmd.obj,
      isAT2: gblIsAT2,
    });

    log(`Starting Configuration notifications of device ${gblDevEUIHex}...`);
    const result = await importConfiguration(service, contents, {
      parameters: gblIsAT2 ? abw.PARAMS : abw.PARAMS_AT3,
      isAT2: gblIsAT2,
      onMessage: log,
    });
    logImportResult(result);
  } catch (error) {
    log(`Argh! ${error}`);
  } finally {
    setConfigurationBusy(false);
  }
}

function logImportResult(result) {
  if (result.success) {
    log(`> The selected Configuration has been imported (${result.imported} parameters).`);
    return;
  }
  log(
    `> Configuration import incomplete: ${result.imported} accepted, ${result.rejected} rejected; settings ${result.saved ? 'saved' : 'not saved'}.`,
  );
}
