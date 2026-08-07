export async function findServices(server) {
    let srv;
    let chr;

    srv = services.abeeway_primary;
    srv.obj = await server.getPrimaryService(srv.uuid);
    chr = srv.chars.system_event;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);
    chr = srv.chars.configuration;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);
    chr = srv.chars.custom_simple_cmd;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);
    chr = srv.chars.custom_mcu_fw_update;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);
    chr = srv.chars.custom_send_cli_cmd;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);
    chr = srv.chars.custom_rcv_serial_data;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);

    srv = services.device_information;
    srv.obj = await server.getPrimaryService(srv.uuid);
    chr = srv.chars.model_number;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);
    // chr = srv.chars.serial_number;
    // chr.obj = await srv.obj.getCharacteristic(chr.uuid);
    chr = srv.chars.firmware_revision;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);
    chr = srv.chars.software_revision;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);
    chr = srv.chars.manufacturer_name;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);

    srv = services.tx_power;
    srv.obj = await server.getPrimaryService(srv.uuid);
    chr = srv.chars.tx_power_level;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);

    srv = services.battery;
    srv.obj = await server.getPrimaryService(srv.uuid);
    chr = srv.chars.battery_level;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);
    chr = srv.chars.battery_power_state;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);

    srv = services.environmental_sensing;
    srv.obj = await server.getPrimaryService(srv.uuid);
    chr = srv.chars.temperature_celsius;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);

    srv = services.immediate_alert;
    srv.obj = await server.getPrimaryService(srv.uuid);
    chr = srv.chars.alert_level;
    chr.obj = await srv.obj.getCharacteristic(chr.uuid);

}


export let services = {
    abeeway_primary: {
        name: 'Abeeway Primary Service',
        uuid: '00008a45-1212-efde-1523-785feabcd123',
        obj: null,
        chars: {
            system_event: {
                name: 'System Event',
                uuid: '00002742-1212-efde-1523-785feabcd123',
                obj: null
            },
            configuration: {
                name: 'Confihuration',
                uuid: '00002740-1212-efde-1523-785feabcd123',
                obj: null
            },
            custom_simple_cmd: {
                name: 'Custom: Command',
                uuid: '0000273d-1212-efde-1523-785feabcd123',
                obj: null
            },
            custom_mcu_fw_update: {
                name: 'Custom: MCU Firmware Update',
                uuid: '0000273e-1212-efde-1523-785feabcd123',
                obj: null
            },
            custom_send_cli_cmd: {
                name: 'Custom: Send CLI Command',
                uuid: '00002748-1212-efde-1523-785feabcd123',
                obj: null
            },
            custom_rcv_serial_data: {
                name: 'Custom: Receive Serial Data',
                uuid: '00002749-1212-efde-1523-785feabcd123',
                obj: null
            },
        }
    },
    device_information: {
        name: "Device Information Service",
        uuid: '0000180a-0000-1000-8000-00805f9b34fb',
        chars: {
            model_number: {
                name: 'Model Number',
                uuid: '00002a24-0000-1000-8000-00805f9b34fb',
                obj: null
            },
            serial_number: {
                name: 'Serial Numbeer',
                uuid: '00002a25-0000-1000-8000-00805f9b34fb',
                obj: null
            },
            firmware_revision: {
                name: 'Firmware Revision',
                uuid: '00002a26-0000-1000-8000-00805f9b34fb',
                obj: null
            },
            software_revision: {
                name: 'Software Reevision',
                uuid: '00002a28-0000-1000-8000-00805f9b34fb',
                obj: null
            },
            manufacturer_name: {
                name: 'Manufacturer Name',
                uuid: '00002a29-0000-1000-8000-00805f9b34fb',
                obj: null
            },
        }
    },
    tx_power: {
        name: 'TX Power Service',
        uuid: '00001804-0000-1000-8000-00805f9b34fb',
        obj: null,
        chars: {
            tx_power_level: {
                name: 'TX Power Level',
                uuid: '00002a07-0000-1000-8000-00805f9b34fb',
                obj: null
            },
        }
    },
    battery: {
        name: 'Battery Service',
        uuid: '0000180f-0000-1000-8000-00805f9b34fb',
        obj: null,
        chars: {
            battery_level: {
                name: 'Battery Level [%]',
                uuid: '00002a19-0000-1000-8000-00805f9b34fb',
                obj: null
            },
            battery_power_state: {
                name: 'Battery State',
                uuid: '00002a1a-0000-1000-8000-00805f9b34fb',
                obj: null
            },
        }
    },
    environmental_sensing: {
        name: 'Environmental Sensing Service',
        uuid: '0000181a-0000-1000-8000-00805f9b34fb',
        obj: null,
        chars: {
            temperature_celsius: {
                name: 'Temperature [°C]',
                uuid: '00002a1f-0000-1000-8000-00805f9b34fb',
                obj: null
            },
        }
    },
    immediate_alert: {
        name: 'Immediate Alert Service',
        uuid: '00001802-0000-1000-8000-00805f9b34fb',
        obj: null,
        chars: {
            alert_level: {
                name: 'Alert Level',
                uuid: '00002a06-0000-1000-8000-00805f9b34fb',
                obj: null
            },
        }
    },
}



export const PERIPHERAL_NAME_MATCH_FILTER = "ABW";

// **********************************************
// *** ABEEWAY PRIMARY SERVICE
// **********************************************

export const SRV_ABEEWAY_PRIMARY = '00008a45-1212-efde-1523-785feabcd123';

// ABEEWAY PRIMARY SERVICE - SYSTEM EVENT CHARACTERISTICS

export const CHR_SYSTEM_EVENT    = '00002742-1212-efde-1523-785feabcd123';

// ABEEWAY PRIMARY SERVICE - CONFIGURATIION CHARACTERISTICS

export const CHR_CONFIGURATION   = '00002740-1212-efde-1523-785feabcd123';

// Protocol Payloads:
export const WR_WRITE_CONF      = 0x01;   // WR_WRITE_PARAM(1B)|ParamId(1B)|ParamValue(4B)
export const WR_READ_CONF       = 0x00;   // WR_READ_PARAM(1B)

export const NOTIF_CONF_SUCCESS = 0x00;
export const NOTIF_CONF_INVALID = 0x01;
export const NOTIF_CONF_FAIL = 0x01;
export const NOTIF_CONF_VALUE_NOT_SUPPORTED = 0x02;
export const NOTIF_CONF_DATA_LENGTH_ERROR = 0x03;

// NOTIFICATION Response: NOTIF_CONF_SUCCESS(1B)/NOTIF_CONF_INVALID(1B)|ParamId(1B)|ParamValue(4B)


// ABEEWAY PRIMARY SERVICE - CUSTOM - COMMAND CHARACTERISTICS

export const CHR_CUSTOM_SIMPLE_CMD = '0000273d-1212-efde-1523-785feabcd123';

// Protocol Payloads:
export const WR_CLEAR_BOND         = 0x99;
export const WR_RESET_TRACKER      = 0xfe;
export const WR_POWER_OFF_TRACKER  = 0xff;

export const WR_FAST_CONN          = 0x00;
export const WR_SLOW_CONN          = 0x01;
export const WR_VERY_FAST_CONN     = 0x02;

export const WR_ENABLE_BLE_CLI     = 0x03;
export const WR_DISABLE_BLE_CLI    = 0x04;
export const WR_SAVE_CONFIG        = 0x05;


export const RR_CUST_CMD_READ_ANS  = 0x00; // RR_READ_ANS

// Possible READ_RSP Payloads:
// [0x00, S]; S => Status (S=0x00 means success)


// ABEEWAY PRIMARY SERVICE - CUSTOM - MCU FIRMWARE UPDATE

export const CHR_CUSTOM_MCU_FW_UPDATE = '0000273e-1212-efde-1523-785feabcd123';

// Protocol Payloads:

export const WR_ENABLE_DFU        = 0x00; // WR_ENABLE_DFU(1B)|DevEUI(8B)
export const WR_START_DFU         = 0x01; // WR_START_DFU(1B)|BinarySize(4B)
export const WR_WRITE_BINARY_DATA = 0x02; // WR_WRITE_BINARY_DATA(1B)|Address(3B)|Data(16B)
export const WR_BINARY_DATA_CRC   = 0x03; // WR_BINARY_DATA_CRC(1B)|CRC(2B)
export const WR_ABORT_DFU         = 0x04; // WR_ABORT_DFU(1B)

export const RR_MCU_FW_UPDATE_READ_ANS   = 0x00; // RR_READ_ANS

export const NOTIF_WRITE_BINARY_DATA_ACK = 0x02; // NOTIF_WRITE_BINARY_DATA_ACK(1B)|Status(1B)|Address(3B)

// *************************************
// For AT2 FW Update
// *************************************

export const AT2_DFU_OPERATION_SUCCESS        = 0x00;
export const AT2_DFU_SRV_NOT_INITIALIZED      = 0x01;
export const AT2_DFU_STORAGE_NOT_INITIALIZED  = 0x02;
export const AT2_DFU_INVALID_DEV_EUI          = 0x03;
export const AT2_DFU_INTERNAL_ERROR_04        = 0x04;
export const AT2_DFU_INTERNAL_ERROR_05        = 0x05;
export const AT2_DFU_OPERATION_TIMEOUT        = 0x06;
export const AT2_DFU_INTERNAL_ERROR_07        = 0x07;
export const AT2_DFU_INTERNAL_ERROR_08        = 0x08;
export const AT2_DFU_CRC_ERROR                = 0x09;
export const AT2_DFU_STORAGE_OPERATION_ERROR  = 0x0A;
export const AT2_DFU_ADDRESS_RECEIVED_ERROR   = 0x0B;
export const AT2_DFU_BINARY_LENGTH_ERROR      = 0x0C;
export const AT2_DFU_BINARY_LENGTH_ERRROR     = 0x0D;
export const AT2_DFU_BATTERY_LEVEL_TOO_LOW    = 0x0E;
export const AT2_DFU_STORAGE_ERROR            = 0x0F;

export const AT2_DFU_STATUS_ARRAY = [
    'The operation completed successfully',
    'Service not initialized',
    'Storage not initialized',
    'Invalid Device EUI argument in the message',
    'Internal error',
    'Internal error',
    'Operation timeout',
    'Internal error',
    'Internal error',
    'Binary CRC error',
    'Storage operation error',
    'Address received error',
    'Binary length error',
    'Device EUI mismatch',
    'Battery level too low to start the DFU',
    'Storage error',
]



// *************************************
// For AT3 Fw upddate
// *************************************

export const DFU_OPERATION_SUCCESS             = 0x00;
export const DFU_SRV_NOT_INITIALIZED           = 0x01;
export const DFU_INVALID_STATE                 = 0x02;
export const DFU_WIFI_INIT_ERROR               = 0x03;
export const DFU_PAYLOAD_DATA_ERROR            = 0x04;
export const DFU_DATA_NULL                     = 0x05;
export const DFU_OPERATION_TIMEOUT             = 0x06;
export const DFU_INTERNAL_ERROR                = 0x07;
export const DFU_OPERATION_ABORTED             = 0x08;
export const DFU_CRC_ERROR                     = 0x09;
export const DFU_OSP_PARSING_ERROR             = 0x0A;
export const DFU_ADDRESS_OFFSET_ERROR          = 0x0B;
export const DFU_BINARY_LENGTH_ERROR           = 0x0C;
export const DFU_DEVEUI_MISMATCH               = 0x0D;
export const DFU_BATTERY_LEVEL_TOO_LOW         = 0x0E;
export const DFU_FLASH_STORAGE_ERROR           = 0x0F;

export const DFU_STATUS_ARRAY = [
    'The operation completed successfully', // 0x00
    'Service not initialized', // 0x01
    'Invalid state', // 0x02
    'WiFi init error', // 0x03
    'Payload data error', // 0x04
    'Data null error', // 0x05
    'Operation timeout', // 0x06
    'Internal error', // 0x07
    'Operation aaborted', // 0x08
    'Binary CRC error', // 0x09
    'OSP parsing error', // 0x0A
    'Address offset error', // 0x0B
    'Binary length error', // 0x0C
    'Device EUI mismatch', // 0x0D
    'Battery level too low', // 0x0E
    'Flash storage error', // 0x0F
]




// ABEEWAY PRIMARY SERVICE - CUSTOM - SEND CLI COMMAND

export const CHR_CUSTOM_SEND_CLI_CMD = '00002748-1212-efde-1523-785feabcd123';

// ABEEWAY PRIMARY SERVICE - CUSTOM - RECEIVE SERIAL DATA

export const CHR_CUSTOM_RCV_SERIAL_DATA = '00002749-1212-efde-1523-785feabcd123';



// **********************************************
// *** NORDIC DFU SERVICE
// **********************************************

// https://developer.nordicsemi.com/nRF51_SDK/nRF51_SDK_v8.x.x/doc/8.0.0/s110/html/a00103.html

// export const DFU_CONTROL_POINT 0x1531
// export const DFU_PACKET 0x1532
// export const DFU_VERSION 0x1534


// **********************************************
// *** DEVICE INFORMATION SERVICE
// **********************************************

export const SRV_DEVICE_INFORMATION = '0000180a-0000-1000-8000-00805f9b34fb';
export const CHR_MODEL_NUMBER       = '00002a24-0000-1000-8000-00805f9b34fb';
export const CHR_SERIAL_NUMBER      = '00002a25-0000-1000-8000-00805f9b34fb';
export const CHR_FIRMWARE_REVISION  = '00002a26-0000-1000-8000-00805f9b34fb';
export const CHR_SOFTWARE_REVISION  = '00002a28-0000-1000-8000-00805f9b34fb';
export const CHR_MANUFACTURER_NAME  = '00002a29-0000-1000-8000-00805f9b34fb';

// **********************************************
// *** TX POWER SERVICE
// **********************************************

export const SRV_TX_POWER = '00001804-0000-1000-8000-00805f9b34fb';
export const CHR_TX_POWER_LEVEL = '00002a07-0000-1000-8000-00805f9b34fb';

// **********************************************
// *** BATTERY SERVICE
// **********************************************

export const SRV_BATTERY = '0000180f-0000-1000-8000-00805f9b34fb';
export const CHR_BATTERY_LEVEL = '00002a19-0000-1000-8000-00805f9b34fb';
export const CHR_BATTERY_POWER_STATE = '00002a1a-0000-1000-8000-00805f9b34fb';

export const CHARGER_PRESENT_AND_CHARGING = 0x77; // => "Charger present and charging.",
export const CHARGER_PRESENT_BUT_NOT_CHARGING = 0x67; // => "Charger present but not charging.",
export const CHARGER_NOT_PRESENT_AND_DISCHARGING = 0x66; // => "Charger not present and discharging.",

// **********************************************
// *** ENVIRONMENTAL SENSING SERVICE
// **********************************************

export const SRV_ENVIRONMENTAL_SENSING = '0000181a-0000-1000-8000-00805f9b34fb';
export const CHR_TEMPERATURE_CELSIUS = '00002a1f-0000-1000-8000-00805f9b34fb';

// **********************************************
// *** IMMEDIATE ALERT SERVICE
// **********************************************

export const SRV_IMMEDIATE_ALERT = '00001802-0000-1000-8000-00805f9b34fb';
export const CHR_ALERT_LEVEL = '00002a06-0000-1000-8000-00805f9b34fb';

export const NO_ALERT = 0x00;
export const MILD_ALERT = 0x01;
export const HIGH_ALERT = 0x02;

export const DEV_EUI_PREFIX_AT2 = "20635F0";
export const DEV_EUI_PREFIX_AT3 = "20635F";



export const CONNECTION_ALERT = `
PLEASE NOTE THAT BEFORE YOU CONNECT ANY DEVICE, YOU MUST PAIR IT WITH YOUR OPERATING SYSTEM MANUALLY!
https://support.google.com/chrome/answer/6362090?visit_id=638683853091405069-3198009601&p=bluetooth&rd=1
IF THE DEVICE HAS BEEN PAIRED TO ANOTHER COMPUTER/PHONE BEFORE, THEN YOU MUST REMOVE THE BLE BOND FIRST.
`;

export const API_ALERT = `
ALERT!:
Web Bluetooth API is not available.
Please make sure the "Experimental Web Platform features" flag is enabled.
This API is available on supported Chrome and Edge browsers.
`;


export const CONFIG_FLAGS = 13;
export const BLE_CLI_ACTIVE = 245;

export const BLE_CNX_ADV_DURATION_AT3 = 0x0b01;

export const PARAM_TYPE_DEPRECATED = 1;
export const PARAM_TYPE_INTEGER = 1;
export const PARAM_TYPE_FLOAT = 2;
export const PARAM_TYPE_STRING = 3;
export const PARAM_TYPE_BYTEARRAY = 4;

export const FW_TYPE_NONE = 0;
export const FW_TYPE_MCU = 1;
export const FW_TYPE_BLE_STACK = 2;

/** @typedef {{ name: string, id: number }} LegacyDeviceParameter */
/** @typedef {'i32' | 'string' | 'array'} ParameterValueType */
/** @typedef {{ name: string, id: number, type: ParameterValueType }} DeviceParameter */

/** @type {LegacyDeviceParameter[]} */
export const PARAMS = [
    { name: 'ul_period', id: 0 },
    { name: 'lora_period', id: 1 },
    { name: 'pw_stat_period', id: 2 },
    { name: 'periodic_pos_period', id: 3 },
    // ["unknown", 4],
    { name: 'geoloc_sensor', id: 5 },
    { name: 'geoloc_method', id: 6 },
    { name: 'antenna', id: 7 },
    { name: 'motion_nb_pos', id: 8 },
    { name: 'gps_timeout', id: 9 },
    { name: 'agps_timeout', id: 10 },
    { name: 'gps_ehpe', id: 11 },
    { name: 'gps_convergence', id: 12 },
    { name: 'config_flags', id: 13 },
    { name: 'transmit_strat', id: 14 },
    { name: 'ble_beacon_cnt', id: 15 },
    { name: 'ble_beacon_timeout', id: 16 },
    { name: 'gps_standby_timeout', id: 17 },
    { name: 'confirmed_ul_bitmap', id: 18 },
    { name: 'confirmed_ul_retry', id: 19 },
    { name: 'motion_sensitivity', id: 20 },
    { name: 'shock_detection', id: 21 },
    { name: 'periodic_activity_period', id: 22 },
    { name: 'motion_duration', id: 23 },
    { name: 'geofencing_scan_period', id: 24 },
    { name: 'geofencing_collect_period', id: 25 },
    { name: 'ble_rssi_filter', id: 26 },
    { name: 'temperature_high', id: 27 },
    { name: 'temperature_low', id: 28 },
    { name: 'temperature_action', id: 29 },
    { name: 'transmit_strat_custom', id: 30 },
    { name: 'network_timeout_check', id: 31 },
    { name: 'network_timeout_reset', id: 32 },
    { name: 'collection_scan_type', id: 33 },
    { name: 'collection_nb_entry', id: 34 },
    { name: 'collection_ble_filter_type', id: 35 },
    { name: 'collection_ble_filter_main_1', id: 36 },
    { name: 'collection_ble_filter_main_2', id: 37 },
    { name: 'collection_ble_filter_sec_value', id: 38 },
    { name: 'collection_ble_filter_sec_mask', id: 39 },
    { name: 'battery_capacity', id: 40 },
    { name: 'reed_switch_configuration', id: 41 },
    { name: 'gnss_constellation', id: 42 },
    { name: 'prox_scan_pwr_min', id: 43 },
    { name: 'prox_distance_coef', id: 44 },
    { name: 'prox_scan_frequency', id: 45 },
    { name: 'prox_backtrace_max_age', id: 46 },
    { name: 'prox_distance_sliding_window', id: 47 },
    { name: 'prox_exposure_50', id: 48 },
    { name: 'prox_exposure_100', id: 49 },
    { name: 'prox_exposure_150', id: 50 },
    { name: 'prox_exposure_200', id: 51 },
    { name: 'prox_exposure_250', id: 52 },
    { name: 'prox_exposure_300', id: 53 },
    { name: 'prox_exposure_400', id: 54 },
    { name: 'prox_alarm_dist_immediate', id: 55 },
    { name: 'prox_alarm_exposure', id: 56 },
    { name: 'prox_warn_dist_immediate', id: 57 },
    { name: 'prox_warn_exposure', id: 58 },
    { name: 'prox_record_dist_immediate', id: 59 },
    { name: 'prox_record_exposure', id: 60 },
    { name: 'prox_alarm_buz_duration', id: 61 },
    { name: 'prox_warn_buz_duration', id: 62 },
    { name: 'prox_contact_policy', id: 63 },
    { name: 'prox_scan_duration', id: 64 },
    { name: 'prox_scan_window', id: 65 },
    { name: 'prox_scan_interval', id: 66 },
    { name: 'prox_alarm_remanence', id: 67 },
    { name: 'prox_warn_remanence', id: 68 },
    { name: 'prox_bcn_repeat', id: 69 },
    { name: 'prox_bcn_tx_power', id: 70 },
    { name: 'prox_reminder_period', id: 71 },
    { name: 'prox_reminder_distance', id: 72 },
    { name: 'prox_warn_disable_dist', id: 73 },
    { name: 'prox_alarm_disable_dist', id: 74 },
    { name: 'prox_max_speed_filter', id: 75 },
    { name: 'prox_max_update', id: 76 },
    { name: 'position_ble_filter_type', id: 77 },
    { name: 'position_ble_filter_main_1', id: 78 },
    { name: 'position_ble_filter_main_2', id: 79 },
    { name: 'position_ble_filter_sec_value', id: 80 },
    { name: 'position_ble_filter_sec_mask', id: 81 },
    { name: 'position_ble_report_type', id: 82 },
    { name: 'buzzer_volume', id: 83 },
    { name: 'angle_detect_mode', id: 84 },
    { name: 'angle_ref_acq', id: 85 },
    { name: 'angle_ref_acc_x', id: 86 },
    { name: 'angle_ref_acc_y', id: 87 },
    { name: 'angle_ref_acc_z', id: 88 },
    { name: 'angle_critical', id: 89 },
    { name: 'angle_critical_hyst', id: 90 },
    { name: 'angle_report_mode', id: 91 },
    { name: 'angle_report_period', id: 92 },
    { name: 'angle_report_repeat', id: 93 },
    { name: 'angle_rising_time', id: 94 },
    { name: 'angle_falling_time', id: 95 },
    { name: 'angle_learning_time', id: 96 },
    { name: 'angle_acc_accuracy', id: 97 },
    { name: 'angle_deviation_delta', id: 98 },
    { name: 'angle_deviation_min_interval', id: 99 },
    { name: 'angle_deviation_max_interval', id: 100 },
    { name: 'default_profile', id: 101 },
    { name: 'password', id: 102 },
    { name: 'gps_t0_timeout', id: 103 },
    { name: 'gps_fix_timeout', id: 104 },
    { name: 'geofencing_scan_duration', id: 105 },
    { name: 'beaconing_type', id: 106 },
    { name: 'beaconing_tx_power', id: 107 },
    { name: 'beaconing_static_interval', id: 108 },
    { name: 'beaconing_motion_interval', id: 109 },
    { name: 'beaconing_motion_duration', id: 110 },
    { name: 'ble_cnx_adv_duration', id: 111 },
    { name: 'beacon_id_0', id: 112 },
    { name: 'beacon_id_1', id: 113 },
    { name: 'beacon_id_2', id: 114 },
    { name: 'beacon_id_3', id: 115 },
    { name: 'beacon_id_4', id: 116 },
    { name: 'sos_period', id: 117 },
    { name: 'motion_debounce', id: 118 },
    { name: 'button_mapping', id: 119 },
    { name: 'default_datarate', id: 120 },
    { name: 'gps_ehpe_motion', id: 121 },
    { name: 'gps_convergence_motion', id: 122 },
    { name: 'gps_t0_timeout_motion', id: 123 },
    // ["ble_cli_active", 245],
    // ["profile", 246],
    // ["consumption", 247],
    // ["ble_bond_info", 248],
    { name: 'mode', id: 249 },
    // ["acc_x_axis", 250],
    // ["acc_y_axis", 251],
    // ["acc_z_axis", 252],
    // ["ble_version", 253],
    // ["firmware_version", 254],
];


/** @type {DeviceParameter[]} */
export const PARAMS_AT3 = [
    { name: 'sys_highest_temperature', id: 0x0000, type: 'i32' },
    { name: 'sys_lowest_temperature', id: 0x0001, type: 'i32' },
    { name: 'sys_power_consumption', id: 0x0002, type: 'i32' },

    { name: 'core_monitoring_period', id: 0x0100, type: 'i32' },
    { name: 'core_status_period', id: 0x0101, type: 'i32' },
    { name: 'core_notif_enable', id: 0x0102, type: 'array' },
    { name: 'core_temp_high_threshold', id: 0x0103, type: 'i32' },
    { name: 'core_temp_low_threshold', id: 0x0104, type: 'i32' },
    { name: 'core_temp_hysteresis', id: 0x0105, type: 'i32' },
    { name: 'core_button1_map', id: 0x0106, type: 'i32' },
    { name: 'core_button2_map', id: 0x0107, type: 'i32' },
    { name: 'core_buttons_timing', id: 0x0108, type: 'i32' },
    { name: 'core_led0_map', id: 0x0109, type: 'array' },
    { name: 'core_led1_map', id: 0x010a, type: 'array' },
    { name: 'core_buzzer_map', id: 0x010b, type: 'array' },
    { name: 'core_almanac_validity', id: 0x010c, type: 'i32' },
    { name: 'core_almanac_outdated_ratio', id: 0x010d, type: 'i32' },
    { name: 'core_cli_password', id: 0x010e, type: 'i32' },
    { name: 'core_db_type_mask', id: 0x010f, type: 'array' },

    { name: 'geoloc_motion_period', id: 0x0200, type: 'i32' },
    { name: 'geoloc_static_period', id: 0x0201, type: 'i32' },
    { name: 'geoloc_sos_period', id: 0x0202, type: 'i32' },
    { name: 'geoloc_motion_nb_start', id: 0x0203, type: 'i32' },
    { name: 'geoloc_motion_nb_stop', id: 0x0204, type: 'i32' },
    { name: 'geoloc_start_stop_period', id: 0x0205, type: 'i32' },
    { name: 'geoloc_gnss_hold_on_mode', id: 0x0206, type: 'i32' },
    { name: 'geoloc_gnss_hold_on_timeout', id: 0x0207, type: 'i32' },
    { name: 'geoloc_profile0_triggers', id: 0x0208, type: 'i32' },
    { name: 'geoloc_profile1_triggers', id: 0x0209, type: 'i32' },
    { name: 'geoloc_profile2_triggers', id: 0x020a, type: 'i32' },
    { name: 'geoloc_gbe_profile0_techno', id: 0x020b, type: 'array' },
    { name: 'geoloc_gbe_profile1_techno', id: 0x020c, type: 'array' },
    { name: 'geoloc_gbe_profile2_techno', id: 0x020d, type: 'array' },

    { name: 'gnss_constellation', id: 0x0300, type: 'i32' },
    { name: 'gnss_max_time', id: 0x0301, type: 'i32' },
    { name: 'gnss_t0_timeout_static', id: 0x0302, type: 'i32' },
    { name: 'gnss_ehpe_static', id: 0x0303, type: 'i32' },
    { name: 'gnss_convergence_static', id: 0x0304, type: 'i32' },
    { name: 'gnss_t0_timeout_motion', id: 0x0305, type: 'i32' },
    { name: 'gnss_ehpe_motion', id: 0x0306, type: 'i32' },
    { name: 'gnss_convergence_motion', id: 0x0307, type: 'i32' },
    { name: 'gnss_standby_time', id: 0x0308, type: 'i32' },
    { name: 'gnss_agnss_max_time', id: 0x0309, type: 'i32' },
    { name: 'gnss_t1_timeout', id: 0x030a, type: 'i32' },

    { name: 'lr_constellation', id: 0x0400, type: 'i32' },
    { name: 'lr_scan_mode', id: 0x0401, type: 'i32' },
    { name: 'lr_nb_scan', id: 0x0402, type: 'i32' },
    { name: 'lr_inter_scan_time', id: 0x0403, type: 'i32' },
    { name: 'lr_wifi_report_nb_bssid', id: 0x0404, type: 'i32' },
    { name: 'lr_wifi_min_nb_bssid', id: 0x0405, type: 'i32' },
    { name: 'lr_wifi_min_rssi', id: 0x0406, type: 'i32' },
    { name: 'lr_wifi_bssid_mac_type', id: 0x0407, type: 'i32' },
    { name: 'lr_rbeacon_type', id: 0x0408, type: 'i32' },
    { name: 'lr_rbeacon_sos_period', id: 0x0409, type: 'i32' },
    { name: 'lr_rbeacon_motion_period', id: 0x040a, type: 'i32' },
    { name: 'lr_rbeacon_static_period', id: 0x040b, type: 'i32' },
    { name: 'lr_rbeacon_ranging_timeout', id: 0x040c, type: 'i32' },

    { name: 'ble_scan1_duration', id: 0x0500, type: 'i32' },
    { name: 'ble_scan1_window', id: 0x0501, type: 'i32' },
    { name: 'ble_scan1_interval', id: 0x0502, type: 'i32' },
    { name: 'ble_scan1_type', id: 0x0503, type: 'i32' },
    { name: 'ble_scan1_min_rssi', id: 0x0504, type: 'i32' },
    { name: 'ble_scan1_min_nb_beacons', id: 0x0505, type: 'i32' },
    { name: 'ble_scan1_filter1_mask', id: 0x0506, type: 'array' },
    { name: 'ble_scan1_filter1_value', id: 0x0507, type: 'array' },
    { name: 'ble_scan1_filter1_offset', id: 0x0508, type: 'i32' },
    { name: 'ble_scan1_filter2_mask', id: 0x0509, type: 'array' },
    { name: 'ble_scan1_filter2_value', id: 0x050a, type: 'array' },
    { name: 'ble_scan1_filter2_offset', id: 0x050b, type: 'i32' },
    { name: 'ble_scan1_nb_beacons', id: 0x050c, type: 'i32' },
    { name: 'ble_scan1_report_type', id: 0x050d, type: 'i32' },
    { name: 'ble_scan1_report_id_ofs', id: 0x050e, type: 'i32' },

    { name: 'ble_scan2_duration', id: 0x0600, type: 'i32' },
    { name: 'ble_scan2_window', id: 0x0601, type: 'i32' },
    { name: 'ble_scan2_interval', id: 0x0602, type: 'i32' },
    { name: 'ble_scan2_type', id: 0x0603, type: 'i32' },
    { name: 'ble_scan2_min_rssi', id: 0x0604, type: 'i32' },
    { name: 'ble_scan2_min_nb_beacons', id: 0x0605, type: 'i32' },
    { name: 'ble_scan2_filter1_mask', id: 0x0606, type: 'array' },
    { name: 'ble_scan2_filter1_value', id: 0x0607, type: 'array' },
    { name: 'ble_scan2_filter1_offset', id: 0x0608, type: 'i32' },
    { name: 'ble_scan2_filter2_mask', id: 0x0609, type: 'array' },
    { name: 'ble_scan2_filter2_value', id: 0x060a, type: 'array' },
    { name: 'ble_scan2_filter2_offset', id: 0x060b, type: 'i32' },
    { name: 'ble_scan2_nb_beacons', id: 0x060c, type: 'i32' },
    { name: 'ble_scan2_report_type', id: 0x060d, type: 'i32' },
    { name: 'ble_scan2_report_id_ofs', id: 0x060e, type: 'i32' },

    { name: 'accelero_motion_sensi', id: 0x0700, type: 'i32' },
    { name: 'accelero_motion_duration', id: 0x0701, type: 'i32' },
    { name: 'accelero_full_scale', id: 0x0702, type: 'i32' },
    { name: 'accelero_output_data_rate', id: 0x0703, type: 'i32' },
    { name: 'accelero_shock_threshold', id: 0x0704, type: 'i32' },

    { name: 'net_selection', id: 0x0800, type: 'i32' },
    { name: 'net_reconnection_spacing_static', id: 0x0801, type: 'i32' },
    { name: 'net_main_probe_timeout_static', id: 0x0802, type: 'i32' },
    { name: 'net_reconnection_spacing_motion', id: 0x0803, type: 'i32' },
    { name: 'net_main_probe_timeout_motion', id: 0x0804, type: 'i32' },

    { name: 'lorawan_cnx_timeout', id: 0x0900, type: 'i32' },
    { name: 'lorawan_heartbeat_period', id: 0x0901, type: 'i32' },
    { name: 'lorawan_probe_max_attempts_static', id: 0x0902, type: 'i32' },
    { name: 'lorawan_probe_period_static', id: 0x0903, type: 'i32' },
    { name: 'lorawan_confirm_notif_map', id: 0x0904, type: 'array' },
    { name: 'lorawan_confirm_notif_retry', id: 0x0905, type: 'i32' },
    { name: 'lorawan_s1_tx_strategy', id: 0x0906, type: 'i32' },
    { name: 'lorawan_s1_ul_port', id: 0x0907, type: 'i32' },
    { name: 'lorawan_s1_dl_port', id: 0x0908, type: 'i32' },
    { name: 'lorawan_probe_period_motion', id: 0x0909, type: 'i32' },
    { name: 'lorawan_probe_max_attempts_motion', id: 0x090a, type: 'i32' },

    { name: 'cell_sim_interface', id: 0x0a00, type: 'i32' },
    { name: 'cell_network_type', id: 0x0a01, type: 'i32' },
    { name: 'cell_search_bands', id: 0x0a02, type: 'array' },
    { name: 'cell_cnx_timeout_static', id: 0x0a03, type: 'i32' },
    { name: 'cell_cnx_timeout_motion', id: 0x0a04, type: 'i32' },
    { name: 'cell_cnx_nw_reconnect_timeout', id: 0x0a05, type: 'i32' },
    { name: 'cell_cnx_max_attempts', id: 0x0a06, type: 'i32' },
    { name: 'cell_access_point_name', id: 0x0a07, type: 'string' },
    { name: 'cell_operator_sim_slot_0', id: 0x0a08, type: 'string' },
    { name: 'cell_operator_sim_slot_1', id: 0x0a09, type: 'string' },
    { name: 'cell_low_power_mode', id: 0x0a0a, type: 'i32' },
    { name: 'cell_psm_tau_period', id: 0x0a0b, type: 'i32' },
    { name: 'cell_psm_active_time', id: 0x0a0c, type: 'i32' },
    { name: 'cell_edrx_pcl', id: 0x0a0d, type: 'i32' },
    { name: 'cell_edrx_ptw', id: 0x0a0e, type: 'i32' },
    { name: 'cell_rai_timeout', id: 0x0a0f, type: 'i32' },
    { name: 'cell_max_probe_attempts', id: 0x0a10, type: 'i32' },
    { name: 'cell_probe_period', id: 0x0a11, type: 'i32' },
    { name: 'cell_s1_transport_proto', id: 0x0a12, type: 'i32' },
    { name: 'cell_s1_ip_url_addr', id: 0x0a13, type: 'string' },
    { name: 'cell_s1_dst_ip_port', id: 0x0a14, type: 'i32' },
    { name: 'cell_s1_src_ip_port', id: 0x0a15, type: 'i32' },
    { name: 'cell_s1_tx_aggr_time', id: 0x0a16, type: 'i32' },
    { name: 'cell_apn_user_id', id: 0x0a17, type: 'string' },
    { name: 'cell_apn_user_pwd', id: 0x0a18, type: 'string' },
    { name: 'cell_apn_auth_protocol', id: 0x0a19, type: 'i32' },
    { name: 'cell_fuota_server_ip_url_addr', id: 0x0a1a, type: 'string' },
    { name: 'cell_restricted_plmns', id: 0x0a1b, type: 'string' },
    { name: 'cell_lpm_recovery_timeout', id: 0x0a1c, type: 'i32' },
    
    { name: 'ble_cnx_tx_power', id: 0x0b00, type: 'i32' },
    { name: 'ble_cnx_adv_duration', id: 0x0b01, type: 'i32' },
    { name: 'ble_cnx_behavior', id: 0x0b02, type: 'i32' },
    { name: 'ble_beacon_tx_power', id: 0x0b03, type: 'i32' },
    { name: 'ble_beacon_type', id: 0x0b04, type: 'i32' },
    { name: 'ble_beacon_identifier', id: 0x0b05, type: 'array' },
    { name: 'ble_beacon_fast_adv_interval', id: 0x0b06, type: 'i32' },
    { name: 'ble_beacon_slow_adv_interval', id: 0x0b07, type: 'i32' },
    { name: 'ble_scan_presence_period', id: 0x0b08, type: 'i32' },
    { name: 'ble_scan_presence_max_time', id: 0x0b09, type: 'i32' },
    
    { name: 'nmeta_dataperiod', id: 0x0c00, type: 'i32' },
    { name: 'sensor0_meas_nsampling', id: 0x0c01, type: 'i32' },
    { name: 'sensor0_high_threshold', id: 0x0c02, type: 'i32' },
    { name: 'sensor0_low_threshold', id: 0x0c03, type: 'i32' },
    { name: 'sensor0_hysteresis', id: 0x0c04, type: 'i32' },
    { name: 'sensor0_meas_nmaxinterval', id: 0x0c05, type: 'i32' },
    { name: 'sensor0_telem_maxinterval', id: 0x0c06, type: 'i32' },
    { name: 'sensor0_cyclic_version', id: 0x0c07, type: 'i32' },
    { name: 'sensor1_meas_nsampling', id: 0x0c08, type: 'i32' },
    { name: 'sensor1_high_threshold', id: 0x0c09, type: 'i32' },
    { name: 'sensor1_low_threshold', id: 0x0c0a, type: 'i32' },
    { name: 'sensor1_hysteresis', id: 0x0c0b, type: 'i32' },
    { name: 'sensor1_meas_nmaxinterval', id: 0x0c0c, type: 'i32' },
    { name: 'sensor1_telem_maxinterval', id: 0x0c0d, type: 'i32' },
    { name: 'sensor1_cyclic_version', id: 0x0c0e, type: 'i32' },
    { name: 'sensor2_meas_nsampling', id: 0x0c0f, type: 'i32' },
    { name: 'sensor2_high_threshold', id: 0x0c10, type: 'i32' },
    { name: 'sensor2_low_threshold', id: 0x0c11, type: 'i32' },
    { name: 'sensor2_hysteresis', id: 0x0c12, type: 'i32' },
    { name: 'sensor2_meas_nmaxinterval', id: 0x0c13, type: 'i32' },
    { name: 'sensor2_telem_maxinterval', id: 0x0c14, type: 'i32' },
    { name: 'sensor2_cyclic_version', id: 0x0c15, type: 'i32' },
    { name: 'sensor3_meas_nsampling', id: 0x0c16, type: 'i32' },
    { name: 'sensor3_high_threshold', id: 0x0c17, type: 'i32' },
    { name: 'sensor3_low_threshold', id: 0x0c18, type: 'i32' },
    { name: 'sensor3_hysteresis', id: 0x0c19, type: 'i32' },
    { name: 'sensor3_meas_nmaxinterval', id: 0x0c1a, type: 'i32' },
    { name: 'sensor3_telem_maxinterval', id: 0x0c1b, type: 'i32' },
    { name: 'sensor3_cyclic_version', id: 0x0c1c, type: 'i32' },
];
