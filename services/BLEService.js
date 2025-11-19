import { BleManager, State } from 'react-native-ble-plx';
import { Platform, PermissionsAndroid } from 'react-native';

class BLEService {
  constructor() {
    this.device = null;
    this.writeCharacteristic = null;
    this.notifyCharacteristic = null;
    this.listeners = [];
    this.isInitialized = false;
    this.bleManager = new BleManager();
  }

  async initialize() {
    if (this.isInitialized) return;
    
    try {
      // Check if BLE is available
      const state = await this.bleManager.state();
      if (state !== State.PoweredOn) {
        throw new Error(`Bluetooth is not powered on. Current state: ${state}`);
      }
      
      this.isInitialized = true;
      console.log('BLE Manager initialized');
      
      // Set up listeners
      this.listeners.push(
        this.bleManager.onStateChange(this.handleStateChange, true)
      );
    } catch (error) {
      console.error('BLE initialization error:', error);
      throw error;
    }
  }

  handleStateChange = (state) => {
    console.log('BLE state changed:', state);
    if (state === State.PoweredOff) {
      this.isInitialized = false;
    }
  };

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
      console.log('Scanning for devices...');
      
      return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          this.bleManager.stopDeviceScan();
          reject(new Error('Scan timeout - no matching device found'));
        }, timeout * 1000 + 1000);

        this.bleManager.startDeviceScan(null, null, (error, device) => {
          if (error) {
            console.error('Scan error:', error);
            clearTimeout(timeoutId);
            this.bleManager.stopDeviceScan();
            reject(error);
            return;
          }

          if (device) {
            const name = device.name || '';
            const matchesPrefix = targetPrefixes.some(prefix => name.startsWith(prefix));
            
            if (matchesPrefix) {
              console.log('Found matching device:', name);
              clearTimeout(timeoutId);
              this.bleManager.stopDeviceScan();
              resolve(device);
            }
          }
        });
      });
    } catch (error) {
      console.error('Scan error:', error);
      throw error;
    }
  }

  async connect(device) {
    try {
      console.log('Connecting to:', device.name);
      const connectedDevice = await device.connect();
      this.device = connectedDevice;
      
      // Wait a bit for connection to stabilize
      await new Promise(resolve => setTimeout(resolve, 900));
      
      // Discover services and characteristics
      const deviceWithServices = await connectedDevice.discoverAllServicesAndCharacteristics();
      console.log('Discovered services and characteristics');
      
      // Find write and notify characteristics
      const services = await deviceWithServices.services();
      
      for (const service of services) {
        const characteristics = await service.characteristics();
        
        for (const char of characteristics) {
          const charUuid = char.uuid.toLowerCase();
          
          // Notify characteristic (FFF1 or FF01)
          if (charUuid.includes('fff1') || charUuid.includes('ff01')) {
            this.notifyCharacteristic = {
              service: service.uuid,
              characteristic: char.uuid,
            };
            
            // Start notifications
            await char.monitor((error, characteristic) => {
              if (error) {
                console.error('Notification error:', error);
                return;
              }
              if (characteristic && characteristic.value) {
                const value = Array.from(characteristic.value);
                const hexString = value.map(b => b.toString(16).padStart(2, '0')).join(' ');
                this.handleNotification({ value, peripheral: device.id, characteristic: char.uuid, service: service.uuid });
              }
            });
            console.log('Notifications enabled for:', char.uuid);
          }
          
          // Write characteristic (FFF2 or FF02)
          if (charUuid.includes('fff2') || charUuid.includes('ff02')) {
            this.writeCharacteristic = {
              service: service.uuid,
              characteristic: char.uuid,
            };
            console.log('Write characteristic found:', char.uuid);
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
        await this.device.cancelConnection();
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
      
      // Convert to base64 for react-native-ble-plx
      const base64Data = Buffer.from(dataArray).toString('base64');
      
      const service = await this.device.services().then(services => 
        services.find(s => s.uuid === this.writeCharacteristic.service)
      );
      const characteristic = await service.characteristics().then(chars => 
        chars.find(c => c.uuid === this.writeCharacteristic.characteristic)
      );
      
      await characteristic.writeWithResponse(base64Data);
      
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
    try {
      // Remove all listeners
      this.listeners.forEach(listener => {
        if (listener && typeof listener.remove === 'function') {
          listener.remove();
        }
      });
      this.listeners = [];
      
      // Disconnect from device
      this.disconnect();
      
      // Destroy BLE manager with timeout
      if (this.bleManager) {
        setTimeout(() => {
          try {
            this.bleManager.destroy();
          } catch (error) {
            console.warn('BLE Manager destroy error:', error);
          }
        }, 100);
      }
    } catch (error) {
      console.warn('BLE Service cleanup error:', error);
    }
  }
}

export default new BLEService();

