/**
 * TLV Command Helper
 * This module provides helper functions to interact with the TLV bridge
 * and send commands to the BLE device
 */

import BLEService from '../services/BLEService';
import { 
  initializeTLVFunctions, 
  sendCmdTLV as tlvSendCmd, 
  sendImageTLV as tlvSendImage, 
  sendGifTLV as tlvSendGif,
  parseTLVHexNotification as tlvParseNotification
} from './tlvFunctions';

// Store reference to the TLV bridge functions
let tlvBridge = null;

// Initialize by loading the bridge
export function initializeTLVBridge() {
  try {
    // Initialize TLV functions
    const functionsInitialized = initializeTLVFunctions();
    if (!functionsInitialized) {
      console.warn('TLV Functions initialization failed');
      return false;
    }
    
    // Also load the TLV bridge for direct access if needed
    tlvBridge = require('./tlvBridge.js');
    
    // Check if the required functions are available
    const availableFunctions = Object.keys(tlvBridge || {});
    console.log('TLV Bridge loaded. Available functions:', availableFunctions);
    
    if (!tlvBridge || !tlvBridge.parse_data) {
      console.warn('parse_data function not found in TLV bridge');
      console.warn('Available functions:', availableFunctions);
      console.warn('Bridge object:', tlvBridge);
      return false;
    }
    
    console.log('TLV Bridge initialized successfully');
    console.log('parse_data function available:', typeof tlvBridge.parse_data);
    console.log('get_count_pkt function available:', typeof tlvBridge.get_count_pkt);
    console.log('deal_rev_data function available:', typeof tlvBridge.deal_rev_data);
    return true;
  } catch (error) {
    console.error('Failed to initialize TLV bridge:', error);
    return false;
  }
}

/**
 * Parse TLV hex notification from device
 */
export function parseTLVHexNotification(hexString) {
  return tlvParseNotification(hexString);
}

/**
 * Send a JSON command through TLV encoding
 */
export async function sendJsonCommand(jsonCmd, gifBase64 = null) {
  try {
    const hasPkts = jsonCmd.pkts_program != null;
    const isGif = hasPkts && 
      (jsonCmd.pkts_program?.property_pro?.send_gif_src === 1);

    console.log('Sending command:', { hasPkts, isGif, cmd: Object.keys(jsonCmd) });

    // Use the appropriate TLV function based on command type
    let success = false;
    
    if (isGif && gifBase64) {
      console.log('Using sendGifTLV');
      success = await tlvSendGif(jsonCmd, gifBase64);
    } else if (hasPkts) {
      console.log('Using sendImageTLV');
      success = await tlvSendImage(jsonCmd);
    } else {
      console.log('Using sendCmdTLV');
      success = await tlvSendCmd(jsonCmd);
    }

    if (success) {
      console.log('Command sent successfully');
    } else {
      console.warn('TLV command failed, using fallback');
      // Fallback to simple command
      const basicCmd = [0x55, 0xAA, 0x04, 0x00, 0x00];
      await BLEService.write(basicCmd);
      console.log('Sent basic command as fallback');
    }

    return true;
  } catch (error) {
    console.error('Send command error:', error);
    throw error;
  }
}

/**
 * Build time sync command
 */
export function buildTimeSyncCommand() {
  const now = new Date();
  
  return {
    cmd: {
      param_dev: {
        date_time: {
          year: now.getFullYear(),
          month: now.getMonth() + 1,
          day: now.getDate(),
          hour: now.getHours(),
          minute: now.getMinutes(),
          second: now.getSeconds(),
          week: now.getDay()
        }
      }
    }
  };
}

/**
 * Build power on command
 */
export function buildPowerOnCommand() {
  return {
    cmd: {
      power: {
        type: 1
      }
    }
  };
}

/**
 * Build power off command
 */
export function buildPowerOffCommand() {
  return {
    cmd: {
      power: {
        type: 0
      }
    }
  };
}

/**
 * Build device info request command
 */
export function buildDeviceInfoCommand() {
  return {
    cmd: {
      get: {
        param_dev: 1
      }
    }
  };
}

/**
 * Build screen points request command
 */
export function buildScreenPointsCommand() {
  return {
    cmd: {
      get: {
        param_dev: 1
      }
    }
  };
}

/**
 * Build image send command - based on official documentation
 */
export function buildImageCommand(imageBase64, programId = 1) {
  // Match Flutter structure exactly
  // Generate random id_res like Flutter does
  const randomBytes = new Uint8Array(20);
  for (let i = 0; i < 20; i++) {
    randomBytes[i] = Math.floor(Math.random() * 256);
  }
  const idRes = Buffer.from(randomBytes).toString('base64');
  const sno = Date.now() % 65535;
  
  return {
    pkts_program: {
      id_pro: programId,  // Flutter uses id_pro
      property_pro: {
        width: 64,
        height: 64,
        type_color: 2,  // Flutter uses 2
        show_now: 1,
        send_gif_src: 0
      },
      list_region: [{
        info_pos: {x: 0, y: 0, w: 64, h: 64},
        list_item: [{
          type_item: "graphic",
          isGif: 0
        }]
      }]
    },
    id_res: idRes,  // Flutter generates random base64
    sno: sno,  // Flutter uses timestamp % 65535
    res_base64: imageBase64  // Flutter puts this at root level
  };
}

/**
 * Build GIF send command - matching Flutter implementation
 * Note: gifBase64 is NOT included in the command structure, it's passed separately
 */
export function buildGifCommand(gifBase64, programId = 1, width = 64, height = 64) {
  // Generate random id_res like Flutter does
  const randomBytes = new Uint8Array(20);
  for (let i = 0; i < 20; i++) {
    randomBytes[i] = Math.floor(Math.random() * 256);
  }
  const idRes = Buffer.from(randomBytes).toString('base64');
  const sno = Date.now() % 65535;
  
  return {
    pkts_program: {
      id_pro: programId,  // Use id_pro (not id_program) to match Flutter
      property_pro: {
        width: width,
        height: height,
        type_color: 2,  // Flutter uses 2 for GIFs
        show_now: 1,
        send_gif_src: 1
      },
      list_region: [{
        info_pos: {x: 0, y: 0, w: width, h: height},
        list_item: [{
          type_item: "graphic",
          isGif: 1,
          info_animate: {model_gif: 3, time_stay: 100}  // Match Flutter's animation settings
          // Note: graphic_data is NOT included here - it's passed separately
        }]
      }]
    },
    id_res: idRes,  // Flutter generates random base64
    sno: sno,  // Flutter uses timestamp % 65535
  };
}

/**
 * Test TLV bridge functionality
 */
export function testTLVBridge() {
  if (!tlvBridge) {
    console.error('TLV Bridge not initialized');
    return false;
  }
  
  try {
    // Test with a simple power command
    const testCmd = buildPowerOnCommand();
    console.log('Testing TLV bridge with command:', testCmd);
    console.log('Command structure:', JSON.stringify(testCmd, null, 2));
    
    const result = tlvBridge.parse_data(testCmd, {});
    console.log('TLV bridge test result:', result);
    console.log('Result type:', typeof result);
    console.log('Result length:', result ? result.length : 'null');
    
    const packetCount = tlvBridge.get_count_pkt ? tlvBridge.get_count_pkt() : 0;
    console.log('Generated packet count:', packetCount);
    
    if (result && packetCount > 0) {
      console.log('TLV bridge test successful - generated data');
      return true;
    } else {
      console.warn('TLV bridge test failed - no data generated');
      return false;
    }
  } catch (error) {
    console.error('TLV bridge test failed:', error);
    return false;
  }
}

