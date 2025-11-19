# BLE Display Card Controller - React Native

A React Native application (built with Expo) that replicates the functionality of the Flutter BLE display card controller. This app allows you to connect to BLE display cards (devices starting with "YS", "LO", or "TL") and control them.

## Features

- 🔍 **Scan & Connect**: Automatically scan for and connect to BLE display cards
- 🕒 **Time Sync**: Synchronize device time with your phone
- 🔌 **Power Control**: Turn the display on or off
- 🖼️ **Image Upload**: Send images to the display (supports static images and GIFs)
- 📊 **Device Info**: Request and view device information
- 📐 **Screen Points**: Get display resolution information

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Expo CLI
- iOS Simulator / Android Emulator or physical device

## Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the Expo development server:**
   ```bash
   npm start
   ```

3. **Run on a device:**
   - **iOS**: Press `i` in the terminal or run `npm run ios`
   - **Android**: Press `a` in the terminal or run `npm run android`
   - **Physical Device**: Scan the QR code with Expo Go app

## Important Notes

### For Physical Devices

This app **requires a physical device** to test BLE functionality. BLE does not work in simulators/emulators.

### Android Setup

For Android, you may need to:

1. Enable location services (required for BLE scanning on Android)
2. Grant Bluetooth and location permissions when prompted
3. For Android 12+, grant the new Bluetooth permissions (BLUETOOTH_SCAN, BLUETOOTH_CONNECT)

### iOS Setup

For iOS:

1. Grant Bluetooth permissions when prompted
2. The app will request photo library access when you try to send an image

### Building for Production

To create a standalone app:

```bash
# For Android
expo build:android

# For iOS
expo build:ios
```

Or use EAS Build:

```bash
# Install EAS CLI
npm install -g eas-cli

# Configure and build
eas build --platform android
eas build --platform ios
```

## Project Structure

```
ble-react-test/
├── App.js                      # Main application component
├── services/
│   └── BLEService.js          # BLE connection and communication service
├── utils/
│   ├── tlvBridge.js           # TLV protocol bridge (from original JavaScript)
│   ├── tlvCommands.js         # Helper functions for TLV commands
│   └── imageProcessor.js      # Image processing utilities
├── assets/                     # App icons and splash screens
├── app.json                    # Expo configuration
└── package.json               # Dependencies
```

## Usage

1. **Launch the app** on your physical device
2. **Grant permissions** when prompted (Bluetooth, Location, Photos)
3. **Tap "Scan & Connect"** to find and connect to your BLE display card
4. Once connected, use the buttons to:
   - Sync time
   - Control power
   - Send images
   - Get device information

## Supported Devices

The app looks for BLE devices with names starting with:
- **YS** (YS display cards)
- **LO** (LO display cards)
- **TL** (TL display cards)

## Troubleshooting

### Connection Issues

- Ensure Bluetooth is enabled on your phone
- Ensure the display card is powered on and in range
- On Android, ensure Location services are enabled
- Try restarting the app or your device

### Permission Issues

- Go to your phone's Settings → Apps → BLE Display Card Controller
- Ensure all permissions are granted (Bluetooth, Location, Photos)

### Image Upload Issues

- Ensure the image is not too large (the app resizes to 64x64)
- Supported formats: JPEG, PNG, GIF
- Check BLE connection status before sending

## Development

### Key Components

**BLEService** (`services/BLEService.js`)
- Manages BLE scanning, connection, and communication
- Handles notifications from the device
- Provides methods for reading/writing characteristics

**TLV Commands** (`utils/tlvCommands.js`)
- Builds command structures for the device
- Encodes data using the TLV protocol
- Provides helper functions for common commands

**Image Processor** (`utils/imageProcessor.js`)
- Converts images to the required format
- Handles BMP24 conversion
- Supports both static images and GIFs

## Dependencies

- **expo**: Framework for React Native development
- **react-native-ble-manager**: BLE communication library
- **expo-image-picker**: Image selection from gallery
- **expo-image-manipulator**: Image processing and resizing
- **buffer**: Binary data handling

## License

This project replicates the functionality of the original Flutter application.

## Support

For issues or questions, please check:
- BLE is enabled and permissions are granted
- Device is in range and powered on
- Using a physical device (not simulator/emulator)

# ble-rn
