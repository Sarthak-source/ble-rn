# Setup Guide - BLE Display Card Controller

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Run on Device

**⚠️ IMPORTANT: This app requires a physical device. BLE does not work on simulators/emulators.**

#### For iOS:
```bash
npm run ios
```
Then select your physical device from Xcode.

#### For Android:
```bash
npm run android
```
Make sure your Android device is connected via USB with USB debugging enabled.

### 3. Alternative: Use Expo Go

1. Install Expo Go on your phone from the App Store (iOS) or Play Store (Android)
2. Start the development server:
   ```bash
   npm start
   ```
3. Scan the QR code with:
   - iOS: Camera app
   - Android: Expo Go app

## Platform-Specific Setup

### Android Setup

1. **Enable Developer Options:**
   - Go to Settings → About Phone
   - Tap "Build Number" 7 times
   - Go back to Settings → Developer Options
   - Enable "USB Debugging"

2. **Connect Device:**
   ```bash
   # Check if device is connected
   adb devices
   ```

3. **Required Permissions:**
   - Bluetooth
   - Location (required for BLE scanning)
   - Storage/Photos (for image selection)

4. **Android 12+ Additional Steps:**
   The app handles the new Bluetooth permissions (BLUETOOTH_SCAN, BLUETOOTH_CONNECT) automatically.

### iOS Setup

1. **Open in Xcode:**
   ```bash
   cd ios
   pod install
   cd ..
   npm run ios
   ```

2. **Select Physical Device:**
   - Open Xcode
   - Select your connected iOS device from the device list
   - Click Run

3. **Trust Developer:**
   - On your iOS device: Settings → General → Device Management
   - Trust your developer certificate

4. **Required Permissions:**
   - Bluetooth (automatic)
   - Photo Library (automatic)

## Testing the App

### 1. First Launch
- Grant all permissions when prompted
- You should see "Ready to scan" status

### 2. Connect to Device
1. Tap "🔍 Scan & Connect"
2. The app will scan for devices with names starting with YS, LO, or TL
3. When found, it will automatically connect

### 3. Test Commands
Once connected, try:
- **🕒 Sync Time**: Synchronizes device time
- **🔌 Power ON/OFF**: Controls display power
- **🖼️ Send Image**: Select an image to display
- **🔎 Get Device Info**: Retrieves device information

## Troubleshooting

### App Won't Start
```bash
# Clear cache and restart
npm start -- --clear
```

### BLE Not Working
- ✅ Using a physical device (not simulator)?
- ✅ Bluetooth enabled on phone?
- ✅ All permissions granted?
- ✅ Location services enabled (Android)?
- ✅ Device in range and powered on?

### Connection Fails
```bash
# Check BLE Manager logs
# On Android: adb logcat | grep BLE
# On iOS: Check Xcode console
```

### Image Upload Issues
- Ensure image format is supported (JPEG, PNG, GIF)
- App automatically resizes to 64x64
- Check BLE connection before sending

### Metro Bundler Issues
```bash
# Kill all Metro processes
killall -9 node

# Clear watchman
watchman watch-del-all

# Clear metro cache
npx expo start -c
```

## Building for Production

### Development Build (Recommended)
```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Configure project
eas build:configure

# Build for Android
eas build --platform android --profile development

# Build for iOS
eas build --platform ios --profile development
```

### Production Build
```bash
# Android APK/AAB
eas build --platform android --profile production

# iOS IPA
eas build --platform ios --profile production
```

## Project Architecture

```
ble-react-test/
├── App.js                          # Main app component
├── services/
│   └── BLEService.js              # BLE connection manager
├── utils/
│   ├── tlvBridge.js               # TLV protocol implementation
│   ├── tlvCommands.js             # Command builders
│   ├── imageProcessor.js          # Image processing
│   └── polyfills.js               # Environment polyfills
├── android/                        # Android-specific config
├── app.json                        # Expo configuration
├── metro.config.js                 # Metro bundler config
└── package.json                    # Dependencies
```

## Key Features Implementation

### BLE Connection Flow
1. Request permissions
2. Initialize BLE Manager
3. Scan for devices (filter by name prefix)
4. Connect to discovered device
5. Discover services and characteristics
6. Enable notifications
7. Ready to send commands

### Command Sending Flow
1. Build JSON command structure
2. Convert to TLV format using bridge
3. Split into packets if needed
4. Send via BLE write characteristic
5. Listen for notifications/responses

### Image Upload Flow
1. Pick image from gallery
2. Resize to 64x64 pixels
3. Convert to BMP24 format
4. Encode as base64
5. Build image command
6. Send via TLV protocol

## Development Tips

### Enable Debug Logs
In `App.js`, the app logs connection states and notifications to console.

### Testing Without Device
While BLE requires physical hardware, you can:
- Test UI layout in simulator
- Mock BLE service for development
- Use Expo Go on physical device for quick testing

### Hot Reload
The app supports hot reload. Changes to most files will update automatically.

### Common Development Commands
```bash
# Start development server
npm start

# Clear cache and restart
npm start -- --clear

# Run on specific device (Android)
npx expo run:android --device

# Run on specific device (iOS)
npx expo run:ios --device

# Check bundle size
npx expo export --output-dir dist
```

## Support Resources

- [Expo Documentation](https://docs.expo.dev/)
- [React Native BLE Manager](https://github.com/innoveit/react-native-ble-manager)
- [Expo Image Picker](https://docs.expo.dev/versions/latest/sdk/imagepicker/)

## Known Limitations

1. **Simulator Support**: BLE functionality only works on physical devices
2. **Android Location**: Required for BLE scanning (Android platform limitation)
3. **Concurrent Connections**: App supports one device at a time
4. **Image Size**: Optimized for 64x64 displays

## Next Steps

After successful setup:
1. ✅ Connect to your BLE display card
2. ✅ Test basic commands (time sync, power)
3. ✅ Try sending an image
4. ✅ Customize UI as needed
5. ✅ Build production version

---

**Need Help?** Check the logs in:
- iOS: Xcode console
- Android: `adb logcat`
- Metro: Terminal where `npm start` is running

