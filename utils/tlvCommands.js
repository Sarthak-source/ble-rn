/**
 * TLV Command Helper
 * This module provides helper functions to interact with the TLV bridge
 * and send commands to the BLE device
 */

import BLEService from '../services/BLEService';

// Store reference to the TLV bridge functions
let tlvBridge = null;

// Initialize by loading the bridge
export function initializeTLVBridge() {
  try {
    // The tlvBridge.js file exports functions through a CommonJS pattern
    // We'll need to evaluate it in a way that works in React Native
    tlvBridge = require('./tlvBridge.js');
    console.log('TLV Bridge initialized');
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
  if (!tlvBridge) {
    console.warn('TLV Bridge not initialized');
    return null;
  }
  
  try {
    // Convert hex string to byte array
    const bytes = hexString.split(' ').map(h => parseInt(h, 16));
    
    // Use the bridge's parse function if available
    if (tlvBridge.deal_rev_data) {
      return tlvBridge.deal_rev_data(new Uint8Array(bytes));
    }
    
    return { raw: bytes };
  } catch (error) {
    console.error('Parse notification error:', error);
    return null;
  }
}

/**
 * Send a JSON command through TLV encoding
 */
export async function sendJsonCommand(jsonCmd, gifBase64 = null) {
  try {
    if (!tlvBridge) {
      throw new Error('TLV Bridge not initialized');
    }

    const hasPkts = jsonCmd.pkts_program != null;
    const isGif = hasPkts && 
      (jsonCmd.pkts_program?.property_pro?.send_gif_src === 1);

    console.log('Sending command:', { hasPkts, isGif, cmd: Object.keys(jsonCmd) });

    // Use the bridge to build the TLV data
    let tlvData;
    
    if (tlvBridge.parse_data) {
      tlvData = tlvBridge.parse_data(jsonCmd, {});
      
      // Get the packets
      const packetCount = tlvBridge.get_count_pkt ? tlvBridge.get_count_pkt() : 0;
      console.log(`Generated ${packetCount} packets`);
      
      // Send packets to BLE device
      for (let i = 0; i < packetCount; i++) {
        // Get packet data (implementation depends on bridge API)
        // For now, we'll send the raw data
        if (tlvData && Array.isArray(tlvData)) {
          await BLEService.write(tlvData);
          // Small delay between packets
          await new Promise(resolve => setTimeout(resolve, 50));
        }
      }
    } else {
      console.warn('parse_data function not available in TLV bridge');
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
  };
}

/**
 * Build power on command
 */
export function buildPowerOnCommand() {
  return {
    power: {
      duration_open: 255,
      open: 1
    }
  };
}

/**
 * Build power off command
 */
export function buildPowerOffCommand() {
  return {
    power: {
      duration_open: 0,
      open: 0
    }
  };
}

/**
 * Build device info request command
 */
export function buildDeviceInfoCommand() {
  return {
    get: {
      param_dev: 1
    }
  };
}

/**
 * Build screen points request command
 */
export function buildScreenPointsCommand() {
  return {
    get: {
      param_dev: 1
    }
  };
}

/**
 * Build image send command
 */
export function buildImageCommand(imageBase64, programId = 1) {
  return {
    pkts_program: {
      id_program: programId,
      property_pro: {
        width: 64,
        height: 64,
        send_gif_src: 0, // 0 for static image, 1 for GIF
        background: { r: 0, g: 0, b: 0 }
      },
      rect: [{
        width: 64,
        height: 64,
        x: 0,
        y: 0,
        items: [{
          type: 'graphic',
          graphic_data: imageBase64
        }]
      }]
    }
  };
}

/**
 * Build GIF send command
 */
export function buildGifCommand(gifBase64, programId = 1) {
  return {
    pkts_program: {
      id_program: programId,
      property_pro: {
        width: 64,
        height: 64,
        send_gif_src: 1,
        background: { r: 0, g: 0, b: 0 }
      },
      rect: [{
        width: 64,
        height: 64,
        x: 0,
        y: 0,
        items: [{
          type: 'graphic',
          gif_data: gifBase64
        }]
      }]
    }
  };
}

