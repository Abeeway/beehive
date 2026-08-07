import * as abw from './abw.js';
import { BluetoothConfigurationService } from './configuration/bluetooth-configuration-service.js';
import {
  exportConfiguration,
  formatExportStatus,
} from './configuration/configuration-workflows.js';
import {
  saveExportedConfiguration,
  setConfigurationBusy,
  showConfigurationForSaving,
} from './configuration/configuration-ui.js';
import { log, setBLESpeed } from './ble-connection-mgmt.js';

export async function onBleExportConfigButtonClick() {
  setConfigurationBusy(true);
  try {
    await setBLESpeed(abw.WR_VERY_FAST_CONN);
    const service = new BluetoothConfigurationService({
      configurationCharacteristic: abw.services.abeeway_primary.chars.configuration.obj,
      saveCharacteristic: abw.services.abeeway_primary.chars.custom_simple_cmd.obj,
      isAT2: gblIsAT2,
    });

    log(`Starting Configuration notifications of device ${gblDevEUIHex}...`);
    const result = await exportConfiguration(service, gblIsAT2 ? abw.PARAMS : abw.PARAMS_AT3, {
      onMessage: log,
    });
    showConfigurationForSaving(result);
    log(`> ${formatExportStatus(result)}`);
  } catch (error) {
    log(`Argh! ${error}`);
  } finally {
    setConfigurationBusy(false);
  }
}

export const onBleSaveConfigButtonClick = saveExportedConfiguration;
