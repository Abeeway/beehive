import * as abw from './abw.js';
import {
  exportConfiguration,
  formatExportStatus,
} from './configuration/configuration-workflows.js';
import {
  saveExportedConfiguration,
  setConfigurationBusy,
  showConfigurationForSaving,
} from './configuration/configuration-ui.js';
import { SerialConfigurationService } from './configuration/serial-configuration-service.js';
import { log } from './ble-connection-mgmt.js';
import { executeCmdGetResponse, makeSureLoggedIn } from './usb-cli.js';

export async function onUsbExportConfigButtonClick() {
  setConfigurationBusy(true);
  try {
    await makeSureLoggedIn();
    const service = new SerialConfigurationService({
      executeCommand: executeCmdGetResponse,
      isAT2: gblIsAT2,
      onMessage: log,
    });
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

export const onUsbSaveConfigButtonClick = saveExportedConfiguration;
