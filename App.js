import './utils/polyfills'; // Load polyfills first
import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import BLEService from './services/BLEService';
import {
  initializeTLVBridge,
  sendJsonCommand,
  buildTimeSyncCommand,
  buildPowerOnCommand,
  buildPowerOffCommand,
  buildDeviceInfoCommand,
  buildScreenPointsCommand,
  buildImageCommand,
  buildGifCommand,
  parseTLVHexNotification,
  testTLVBridge,
} from './utils/tlvCommands';
import {
  convertToBmp24,
  isGif,
  readFileAsBase64,
} from './utils/imageProcessor';

export default function App() {
  const [status, setStatus] = useState('Initializing...');
  const [deviceName, setDeviceName] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [lastProgramId, setLastProgramId] = useState(1);
  const [deviceInfo, setDeviceInfo] = useState(null);
  const [screenWidth, setScreenWidth] = useState(null);
  const [screenHeight, setScreenHeight] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);

  useEffect(() => {
    initializeApp();
    
    return () => {
      // Add timeout to prevent TurboModule timeout
      setTimeout(() => {
        try {
          BLEService.cleanup();
        } catch (error) {
          console.warn('App cleanup error:', error);
        }
      }, 100);
    };
  }, []);

  const initializeApp = async () => {
    try {
      setStatus('Initializing BLE...');
      
      // Initialize TLV Bridge
      const bridgeInitialized = initializeTLVBridge();
      if (!bridgeInitialized) {
        setStatus('Warning: TLV Bridge initialization failed');
      } else {
        // Test TLV bridge functionality
        const testResult = testTLVBridge();
        if (testResult) {
          console.log('TLV Bridge test passed');
        } else {
          console.warn('TLV Bridge test failed');
        }
      }
      
      // Initialize BLE Manager
      await BLEService.initialize();
      
      // Request permissions
      setStatus('Requesting permissions...');
      const permissionsGranted = await BLEService.requestPermissions();
      
      if (!permissionsGranted) {
        setStatus('Permissions denied. Please enable Bluetooth permissions.');
        return;
      }
      
      // Set up notification callback
      BLEService.setNotificationCallback((value, hexString) => {
        setStatus(`Notification: ${hexString.substring(0, 50)}...`);
        const parsed = parseTLVHexNotification(hexString);
        if (parsed) {
          console.log('Parsed notification:', parsed);
          // Update device info if available
          if (parsed.deviceInfo) {
            setDeviceInfo(parsed.deviceInfo);
          }
        }
      });
      
      setStatus('Ready to scan. Tap "Scan & Connect" to begin.');
    } catch (error) {
      setStatus(`Initialization error: ${error.message}`);
      console.error(error);
    }
  };

  const scanAndConnect = async () => {
    try {
      setIsScanning(true);
      setStatus('Scanning for BLE display cards...');
      
      const peripheral = await BLEService.scan(['YS', 'LO', 'TL'], 10);
      
      setStatus(`Found device: ${peripheral.name}. Connecting...`);
      await BLEService.connect(peripheral);
      
      setDeviceName(peripheral.name);
      setIsConnected(true);
      setStatus('Connected! Ready to send commands.');
    } catch (error) {
      setStatus(`Connection error: ${error.message}`);
      console.error(error);
    } finally {
      setIsScanning(false);
    }
  };

  const disconnect = async () => {
    try {
      await BLEService.disconnect();
      setDeviceName(null);
      setIsConnected(false);
      setStatus('Disconnected. Ready to scan again.');
    } catch (error) {
      setStatus(`Disconnect error: ${error.message}`);
    }
  };

  const sendTimeSync = async () => {
    try {
      setStatus('Sending time sync...');
      const cmd = buildTimeSyncCommand();
      await sendJsonCommand(cmd);
      setStatus('Time sync sent successfully!');
    } catch (error) {
      setStatus(`Time sync error: ${error.message}`);
      Alert.alert('Error', error.message);
    }
  };

  const sendPowerOn = async () => {
    try {
      setStatus('Sending power ON...');
      const cmd = buildPowerOnCommand();
      await sendJsonCommand(cmd);
      setStatus('Power ON sent successfully!');
    } catch (error) {
      setStatus(`Power ON error: ${error.message}`);
      Alert.alert('Error', error.message);
    }
  };

  const sendPowerOff = async () => {
    try {
      setStatus('Sending power OFF...');
      const cmd = buildPowerOffCommand();
      await sendJsonCommand(cmd);
      setStatus('Power OFF sent successfully!');
    } catch (error) {
      setStatus(`Power OFF error: ${error.message}`);
      Alert.alert('Error', error.message);
    }
  };

  const getDeviceInfo = async () => {
    try {
      setStatus('Requesting device info...');
      const cmd = buildDeviceInfoCommand();
      await sendJsonCommand(cmd);
      setStatus('Device info request sent. Waiting for response...');
    } catch (error) {
      setStatus(`Device info error: ${error.message}`);
      Alert.alert('Error', error.message);
    }
  };

  const getScreenPoints = async () => {
    try {
      setStatus('Requesting screen points...');
      const cmd = buildScreenPointsCommand();
      await sendJsonCommand(cmd);
      setStatus('Screen points request sent. Waiting for response...');
    } catch (error) {
      setStatus(`Screen points error: ${error.message}`);
      Alert.alert('Error', error.message);
    }
  };

  const pickAndSendImage = async () => {
    try {
      // Request media library permissions
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (permissionResult.status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant permission to access photos');
        return;
      }

      setStatus('Pick an image...');
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      });

      if (result.canceled) {
        setStatus('Image selection canceled');
        return;
      }

      const imageUri = result.assets[0].uri;
      setStatus('Processing image...');

      // Check if it's a GIF
      const isGifImage = imageUri.toLowerCase().endsWith('.gif');
      
      let cmd;
      let gifBase64 = null;
      
      if (isGifImage) {
        setStatus('Sending GIF...');
        // Only read base64 for GIFs
        const base64Data = await readFileAsBase64(imageUri);
        gifBase64 = base64Data;
        cmd = buildGifCommand(base64Data, lastProgramId);
        // For GIFs, use original image for preview
        setPreviewImage(imageUri);
      } else {
        setStatus('Converting and sending image...');
        // For images, convertToBmp24 handles everything internally
        // No need to read base64 separately - it's faster this way
        const processedImage = await convertToBmp24(imageUri);
        cmd = buildImageCommand(processedImage.base64, lastProgramId);
        // Use corrected preview URI (reverse-scrambled) for display
        // This shows the image as it should look, not as it's encoded
        setPreviewImage(processedImage.previewUri || imageUri);
      }

      await sendJsonCommand(cmd, gifBase64);
      
      setLastProgramId(lastProgramId + 1);
      setStatus(`${isGifImage ? 'GIF' : 'Image'} sent successfully! Program ID: ${lastProgramId}`);
    } catch (error) {
      setStatus(`Image send error: ${error.message}`);
      Alert.alert('Error', error.message);
      console.error(error);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>BLE Display Card Controller</Text>
      </View>
      
      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Status Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Status</Text>
          <Text style={styles.statusText}>{status}</Text>
          
          {deviceName && (
            <View style={styles.deviceInfo}>
              <Text style={styles.deviceName}>📱 Connected to: {deviceName}</Text>
              <Text style={styles.connectionStatus}>
                {isConnected ? '🟢 Connected' : '🔴 Disconnected'}
              </Text>
            </View>
          )}
          
          {lastProgramId > 1 && (
            <Text style={styles.infoText}>Last Program ID: {lastProgramId - 1}</Text>
          )}
          
          {screenWidth && screenHeight && (
            <Text style={styles.infoText}>
              Screen: {screenWidth} × {screenHeight} ({screenWidth * screenHeight} points)
            </Text>
          )}
          
          {deviceInfo && (
            <View style={styles.deviceInfoBox}>
              <Text style={styles.deviceInfoText}>Device Info:</Text>
              <Text style={styles.deviceInfoText}>{JSON.stringify(deviceInfo, null, 2)}</Text>
            </View>
          )}
        </View>

        {/* Preview Image */}
        {previewImage && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Last Image Preview</Text>
            <Image source={{ uri: previewImage }} style={styles.previewImage} />
          </View>
        )}

        {/* Connection Controls */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Connection</Text>
          
          {!isConnected ? (
            <TouchableOpacity
              style={[styles.button, styles.primaryButton, isScanning && styles.disabledButton]}
              onPress={scanAndConnect}
              disabled={isScanning}
            >
              {isScanning ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>🔍 Scan & Connect</Text>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.button, styles.dangerButton]}
              onPress={disconnect}
            >
              <Text style={styles.buttonText}>🔌 Disconnect</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Command Controls */}
        {isConnected && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Commands</Text>
            
            <TouchableOpacity style={[styles.button, styles.infoButton]} onPress={sendTimeSync}>
              <Text style={styles.buttonText}>🕒 Sync Time</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.button, styles.successButton]} onPress={sendPowerOn}>
              <Text style={styles.buttonText}>🔌 Power ON</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.button, styles.dangerButton]} onPress={sendPowerOff}>
              <Text style={styles.buttonText}>⛔ Power OFF</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.button, styles.primaryButton]} onPress={pickAndSendImage}>
              <Text style={styles.buttonText}>🖼️ Send Image</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.button, styles.infoButton]} onPress={getDeviceInfo}>
              <Text style={styles.buttonText}>🔎 Get Device Info</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.button, styles.infoButton]} onPress={getScreenPoints}>
              <Text style={styles.buttonText}>📐 Get Screen Points</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#2196F3',
    paddingTop: Platform.OS === 'ios' ? 50 : 30,
    paddingBottom: 20,
    paddingHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 15,
    color: '#333',
  },
  statusText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  deviceInfo: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#e3f2fd',
    borderRadius: 5,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1976D2',
    marginBottom: 5,
  },
  connectionStatus: {
    fontSize: 14,
    color: '#666',
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
  deviceInfoBox: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#f5f5f5',
    borderRadius: 5,
  },
  deviceInfoText: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#333',
  },
  previewImage: {
    width: 200,
    height: 200,
    alignSelf: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  button: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginBottom: 10,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#2196F3',
  },
  successButton: {
    backgroundColor: '#4CAF50',
  },
  dangerButton: {
    backgroundColor: '#f44336',
  },
  infoButton: {
    backgroundColor: '#FF9800',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
