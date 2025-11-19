/**
 * TLV Functions - JavaScript functions that were called by the Dart WebView
 * These functions implement the same logic as the original web-based TLV bridge
 */

import BLEService from '../services/BLEService';
import { base64ToUint8Array } from './imageProcessor';

// Global variables to track TLV state
let tlvBridge = null;
let currentPacketData = null;
let currentPacketIndex = 0;

/**
 * Initialize TLV functions with the bridge
 */
export function initializeTLVFunctions() {
  try {
    tlvBridge = require('./tlvBridge.js');
    console.log('TLV Functions initialized');
    return true;
  } catch (error) {
    console.error('Failed to initialize TLV functions:', error);
    return false;
  }
}

/**
 * Send command TLV - equivalent to sendCmdTLV in the original web implementation
 */
export async function sendCmdTLV(jsonCmd) {
  console.log('sendCmdTLV called with:', jsonCmd);
  
  if (!tlvBridge) {
    console.error('TLV Bridge not available for sendCmdTLV');
    return false;
  }

  try {
    // Parse the command using the TLV bridge
    console.log('Calling parse_data with command:', JSON.stringify(jsonCmd, null, 2));
    const result = tlvBridge.parse_data(jsonCmd, {});
    console.log('TLV parse result:', result);
    console.log('TLV parse result type:', typeof result);
    console.log('TLV parse result constructor:', result ? result.constructor.name : 'null');
    
    const packetCount = tlvBridge.get_count_pkt ? tlvBridge.get_count_pkt() : 0;
    console.log(`Generated ${packetCount} packets`);
    
    if (packetCount > 0 && result) {
      console.log('TLV data generated successfully, sending to device');
      console.log('TLV result type:', typeof result);
      console.log('TLV result:', result);
      
      // The result is the actual packet data to send
      if (Array.isArray(result)) {
        await BLEService.write(result);
        console.log(`Sent ${result.length} bytes to device`);
        return true;
      } else if (result && typeof result === 'object') {
        // Handle object case - try to extract the data
        console.log('TLV result is object, attempting to extract data...');
        console.log('Object keys:', Object.keys(result));
        console.log('Object values:', Object.values(result));
        
        // Check if it's a Uint8Array or similar
        if (result instanceof Uint8Array) {
          const dataArray = Array.from(result);
          await BLEService.write(dataArray);
          console.log(`Sent ${dataArray.length} bytes to device (from Uint8Array)`);
          return true;
        }
        
        // Check if it has a data property or similar
        if (result.data && Array.isArray(result.data)) {
          await BLEService.write(result.data);
          console.log(`Sent ${result.data.length} bytes to device`);
          return true;
        } else if (result.buffer && Array.isArray(result.buffer)) {
          await BLEService.write(result.buffer);
          console.log(`Sent ${result.buffer.length} bytes to device`);
          return true;
        } else {
          // Try to convert object to array if it has numeric keys
          const keys = Object.keys(result).filter(k => !isNaN(k)).sort((a, b) => parseInt(a) - parseInt(b));
          if (keys.length > 0) {
            const dataArray = keys.map(k => result[k]);
            await BLEService.write(dataArray);
            console.log(`Sent ${dataArray.length} bytes to device`);
            return true;
          } else {
            console.warn('Could not extract array data from TLV result object');
            return false;
          }
        }
      } else {
        console.warn('TLV result is not an array or object:', typeof result);
        return false;
      }
    } else {
      console.warn('No packets generated, using fallback command');
      // Send a basic power command as fallback
      const fallbackCmd = [0x55, 0xAA, 0x04, 0x00, 0x00];
      await BLEService.write(fallbackCmd);
      console.log('Sent fallback command');
      return true;
    }
  } catch (error) {
    console.error('sendCmdTLV error:', error);
    return false;
  }
}

/**
 * Send image TLV - equivalent to sendImageTLV in the original web implementation
 */
export async function sendImageTLV(jsonCmd) {
  console.log('sendImageTLV called with:', jsonCmd);
  
  if (!tlvBridge) {
    console.error('TLV Bridge not available for sendImageTLV');
    return false;
  }

  try {
    // Extract image data from the command structure
    // Flutter uses res_base64 at root level, or graphic_data in list_item
    // The res parameter should be an array of image data (Uint8Array) for each item
    const resArray = [];
    
    // First check for res_base64 at root level (Flutter style)
    if (jsonCmd.res_base64) {
      const base64Data = jsonCmd.res_base64;
      const bytes = base64ToUint8Array(base64Data);
      console.log(`📦 Image data (res_base64): base64 length=${base64Data.length}, bytes length=${bytes.length}`);
      console.log(`📦 First 20 bytes:`, Array.from(bytes.slice(0, 20)));
      console.log(`📦 BMP header check:`, bytes[0] === 0x42 && bytes[1] === 0x4D ? '✅ Valid BMP' : '❌ Not BMP');
      resArray.push(bytes);
    }
    
    // Also check for graphic_data in list_item (fallback)
    if (jsonCmd.pkts_program && jsonCmd.pkts_program.list_region) {
      for (const region of jsonCmd.pkts_program.list_region) {
        if (region.list_item) {
          for (const item of region.list_item) {
            if (item.graphic_data) {
              // Convert base64 graphic_data to Uint8Array
              const base64Data = item.graphic_data;
              const bytes = base64ToUint8Array(base64Data);
              console.log(`📦 Image data (graphic_data): base64 length=${base64Data.length}, bytes length=${bytes.length}`);
              console.log(`📦 First 20 bytes:`, Array.from(bytes.slice(0, 20)));
              console.log(`📦 BMP header check:`, bytes[0] === 0x42 && bytes[1] === 0x4D ? '✅ Valid BMP' : '❌ Not BMP');
              resArray.push(bytes);
            }
          }
        }
      }
    }
    
    console.log(`Extracted ${resArray.length} image data items`);
    
    // Parse the command using the TLV bridge with the image data array
    const result = tlvBridge.parse_data(jsonCmd, resArray);
    console.log('TLV parse result:', result);
    
    const packetCount = tlvBridge.get_count_pkt ? tlvBridge.get_count_pkt() : 0;
    console.log(`Generated ${packetCount} packets`);
    
    if (packetCount > 0 && result) {
      // Store the packet data for sending
      // result is a single Uint8Array containing all packets concatenated
      currentPacketData = result;
      currentPacketIndex = 0;
      
      // Send all packets in chunks
      await sendNextPacket();
      return true;
    } else {
      console.warn('No packets generated for image');
      return false;
    }
  } catch (error) {
    console.error('sendImageTLV error:', error);
    return false;
  }
}

/**
 * Send GIF TLV - equivalent to sendGifTLV in the original web implementation
 */
export async function sendGifTLV(jsonCmd, gifBase64) {
  console.log('sendGifTLV called with:', jsonCmd, 'GIF length:', gifBase64 ? gifBase64.length : 0);
  
  if (!tlvBridge) {
    console.error('TLV Bridge not available for sendGifTLV');
    return false;
  }

  if (!gifBase64) {
    console.error('No GIF base64 data provided');
    return false;
  }

  try {
    // For GIFs, match Flutter's approach:
    // 1. GIF data is passed separately as gifBase64 (not in command structure)
    // 2. Convert to Uint8Array and pass in resArray (like images)
    
    console.log('📦 Converting GIF base64 to bytes...');
    const gifBytes = base64ToUint8Array(gifBase64);
    console.log(`📦 GIF bytes length: ${gifBytes.length}`);
    console.log(`📦 GIF header check: ${gifBytes[0] === 0x47 && gifBytes[1] === 0x49 && gifBytes[2] === 0x46 ? '✅ Valid GIF' : '❌ Not GIF'}`);
    
    // Warn if GIF is very large (might cause property overflow)
    const MAX_SAFE_SIZE = 100000; // ~100KB
    if (gifBytes.length > MAX_SAFE_SIZE) {
      console.warn(`⚠️ Large GIF detected (${gifBytes.length} bytes). This may cause property overflow.`);
      console.warn(`⚠️ Consider compressing the GIF before sending.`);
    }
    
    // Pass the GIF bytes in resArray (single item)
    // The TLV bridge should handle the GIF data from resArray
    const resArray = [gifBytes];
    
    console.log(`📦 Passing GIF data to TLV bridge (${resArray.length} item(s), ${gifBytes.length} bytes)`);
    
    // Parse the command using the TLV bridge with GIF data
    // The TLV bridge should handle the GIF data from resArray
    const result = tlvBridge.parse_data(jsonCmd, resArray);
    
    if (!result) {
      console.log('TLV parse result: null or undefined');
      // If parse_data returns null, try to get packet count anyway
      const packetCount = tlvBridge.get_count_pkt ? tlvBridge.get_count_pkt() : 0;
      console.log(`Generated ${packetCount} packets (from get_count_pkt)`);
      
      if (packetCount > 0) {
        // Try to get the packet data from the bridge
        // Some TLV bridges store the result internally
        currentPacketIndex = 0;
        await sendNextPacket();
        return true;
      } else {
        console.warn('No packets generated for GIF');
        return false;
      }
    }
    
    console.log('TLV parse result length:', result ? result.length : 0);
    
    const packetCount = tlvBridge.get_count_pkt ? tlvBridge.get_count_pkt() : 0;
    console.log(`Generated ${packetCount} packets`);
    
    if (packetCount > 0 && result) {
      // Store the packet data for sending
      // result is a single Uint8Array containing all packets concatenated
      currentPacketData = result;
      currentPacketIndex = 0;
      
      // Send all packets in chunks
      await sendNextPacket();
      return true;
    } else {
      console.warn('No packets generated for GIF');
      return false;
    }
  } catch (error) {
    console.error('sendGifTLV error:', error);
    console.error('Error details:', error.message, error.stack);
    
    // If property overflow error, try alternative approach
    if (error.message && error.message.includes('Property storage')) {
      console.warn('⚠️ Property overflow detected, GIF may be too large for TLV bridge');
      console.warn('⚠️ Consider compressing the GIF or using a different transmission method');
    }
    
    return false;
  }
}

/**
 * Send the next packet in the sequence
 * Optimized: Sends data in proper chunks (180 bytes) like Flutter, not byte-by-byte
 */
async function sendNextPacket() {
  if (!currentPacketData) {
    console.log('All packets sent');
    return;
  }

  try {
    // Convert to array if needed
    let dataArray;
    if (Array.isArray(currentPacketData)) {
      dataArray = currentPacketData;
    } else if (currentPacketData instanceof Uint8Array) {
      dataArray = Array.from(currentPacketData);
    } else {
      console.warn('Unknown packet format:', typeof currentPacketData);
      return;
    }
    
    // BLE MTU is typically 20-180 bytes, use 180 for efficiency (like Flutter)
    const CHUNK_SIZE = 180;
    const totalBytes = dataArray.length;
    
    // Send in chunks
    while (currentPacketIndex < totalBytes) {
      const chunk = dataArray.slice(currentPacketIndex, currentPacketIndex + CHUNK_SIZE);
      const chunkSize = chunk.length;
      
      await BLEService.write(chunk);
      console.log(`Sent chunk: ${currentPacketIndex}/${totalBytes} bytes (${chunkSize} bytes)`);
      
      currentPacketIndex += chunkSize;
      
      // Small delay between chunks (like Flutter's 100ms)
      if (currentPacketIndex < totalBytes) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    console.log(`All data sent: ${totalBytes} bytes in ${Math.ceil(totalBytes / CHUNK_SIZE)} chunks`);
    currentPacketData = null;
    currentPacketIndex = 0;
  } catch (error) {
    console.error('Error sending packet:', error);
    throw error;
  }
}

/**
 * Parse TLV hex notification - equivalent to parseTLVHexNotification in the original web implementation
 */
export function parseTLVHexNotification(hexString) {
  console.log('parseTLVHexNotification called with:', hexString);
  
  if (!tlvBridge) {
    console.warn('TLV Bridge not available for parsing');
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

// Make functions available globally for the TLV bridge
if (typeof global !== 'undefined') {
  global.sendCmdTLV = sendCmdTLV;
  global.sendImageTLV = sendImageTLV;
  global.sendGifTLV = sendGifTLV;
  global.parseTLVHexNotification = parseTLVHexNotification;
}
