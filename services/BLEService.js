import BleManager from 'react-native-ble-manager';
import { NativeModules, NativeEventEmitter, Platform, PermissionsAndroid } from 'react-native';

const BleManagerModule = NativeModules.BleManager;
const bleManagerEmitter = new NativeEventEmitter(BleManagerModule);

class BLEService {
  constructor() {
    this.device = null;
    this.writeCharacteristic = null;
    this.notifyCharacteristic = null;
    this.listeners = [];
    this.isInitialized = false;
  }

  async initialize() {
    if (this.isInitialized) return;
    
    try {
      await BleManager.start({ showAlert: false });
      this.isInitialized = true;
      console.log('BLE Manager initialized');
      
      // Set up listeners
      this.listeners.push(
        bleManagerEmitter.addListener('BleManagerDiscoverPeripheral', this.handleDiscoverPeripheral),
        bleManagerEmitter.addListener('BleManagerStopScan', this.handleStopScan),
        bleManagerEmitter.addListener('BleManagerDisconnectPeripheral', this.handleDisconnect),
        bleManagerEmitter.addListener('BleManagerDidUpdateValueForCharacteristic', this.handleNotification)
      );
    } catch (error) {
      console.error('BLE initialization error:', error);
      throw error;
    }
  }

  async requestPermissions() {
    if (Platform.OS === 'android') {
      if (Platform.Version >= 31) {
        // Android 12+
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
        return Object.values(granted).every(
          (status) => status === PermissionsAndroid.RESULTS.GRANTED
        );
      } else {
        // Android 11 and below
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      }
    }
    return true; // iOS handles permissions automatically
  }

  handleDiscoverPeripheral = (peripheral) => {
    console.log('Discovered peripheral:', peripheral.name || peripheral.id);
  };

  handleStopScan = () => {
    console.log('Scan stopped');
  };

  handleDisconnect = ({ peripheral }) => {
    console.log('Peripheral disconnected:', peripheral);
    if (this.device && this.device.id === peripheral) {
      this.device = null;
      this.writeCharacteristic = null;
      this.notifyCharacteristic = null;
    }
  };

  handleNotification = ({ value, peripheral, characteristic, service }) => {
    // Convert value array to hex string
    const hexString = value.map(b => b.toString(16).padStart(2, '0')).join(' ');
    console.log('Notification received:', hexString);
    
    if (this.onNotificationReceived) {
      this.onNotificationReceived(value, hexString);
    }
  };

  async scan(targetPrefixes = ['YS', 'LO', 'TL'], timeout = 5) {
    try {
      await BleManager.scan([], timeout, false);
      console.log('Scanning for devices...');
      
      return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          reject(new Error('Scan timeout - no matching device found'));
        }, timeout * 1000 + 1000);

        const discoverListener = bleManagerEmitter.addListener(
          'BleManagerDiscoverPeripheral',
          (peripheral) => {
            const name = peripheral.name || '';
            const matchesPrefix = targetPrefixes.some(prefix => name.startsWith(prefix));
            
            if (matchesPrefix) {
              console.log('Found matching device:', name);
              clearTimeout(timeoutId);
              discoverListener.remove();
              BleManager.stopScan();
              resolve(peripheral);
            }
          }
        );
      });
    } catch (error) {
      console.error('Scan error:', error);
      throw error;
    }
  }

  async connect(peripheral) {
    try {
      console.log('Connecting to:', peripheral.name);
      await BleManager.connect(peripheral.id);
      this.device = peripheral;
      
      // Wait a bit for connection to stabilize
      await new Promise(resolve => setTimeout(resolve, 900));
      
      // Retrieve services
      const peripheralInfo = await BleManager.retrieveServices(peripheral.id);
      console.log('Retrieved services:', peripheralInfo);
      
      // Find write and notify characteristics
      for (const service of peripheralInfo.services || []) {
        for (const char of service.characteristics || []) {
          const charUuid = char.characteristic.toLowerCase();
          
          // Notify characteristic (FFF1 or FF01)
          if (charUuid.includes('fff1') || charUuid.includes('ff01')) {
            this.notifyCharacteristic = {
              service: service.uuid,
              characteristic: char.characteristic,
            };
            
            // Start notifications
            await BleManager.startNotification(
              peripheral.id,
              service.uuid,
              char.characteristic
            );
            console.log('Notifications enabled for:', char.characteristic);
          }
          
          // Write characteristic (FFF2 or FF02)
          if (charUuid.includes('fff2') || charUuid.includes('ff02')) {
            this.writeCharacteristic = {
              service: service.uuid,
              characteristic: char.characteristic,
            };
            console.log('Write characteristic found:', char.characteristic);
          }
        }
      }
      
      if (!this.writeCharacteristic) {
        throw new Error('Write characteristic not found');
      }
      
      return true;
    } catch (error) {
      console.error('Connection error:', error);
      throw error;
    }
  }

  async disconnect() {
    if (this.device) {
      try {
        await BleManager.disconnect(this.device.id);
        this.device = null;
        this.writeCharacteristic = null;
        this.notifyCharacteristic = null;
      } catch (error) {
        console.error('Disconnect error:', error);
      }
    }
  }

  async write(data) {
    if (!this.device || !this.writeCharacteristic) {
      throw new Error('Device not connected or write characteristic not found');
    }

    try {
      // Ensure data is an array of numbers
      const dataArray = Array.isArray(data) ? data : Array.from(data);
      
      await BleManager.write(
        this.device.id,
        this.writeCharacteristic.service,
        this.writeCharacteristic.characteristic,
        dataArray,
        255 // max length for write without response
      );
      
      console.log(`Wrote ${dataArray.length} bytes to device`);
    } catch (error) {
      console.error('Write error:', error);
      throw error;
    }
  }

  setNotificationCallback(callback) {
    this.onNotificationReceived = callback;
  }

  isConnected() {
    return this.device !== null && this.writeCharacteristic !== null;
  }

  getDeviceName() {
    return this.device ? this.device.name : null;
  }

  cleanup() {
    this.listeners.forEach(listener => listener.remove());
    this.listeners = [];
    this.disconnect();
  }
}

export default new BLEService();

