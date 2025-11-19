# Usage Examples

## Basic Usage Flow

### 1. Start the App
```bash
npm start
# Then scan QR code with Expo Go on your physical device
# OR
npm run android  # for Android device
npm run ios      # for iOS device
```

### 2. Grant Permissions
When the app launches, it will request:
- ✅ Bluetooth permissions
- ✅ Location permissions (Android)
- ✅ Photo library access (when sending images)

**Important:** Grant all permissions for full functionality.

### 3. Connect to Device

1. Tap **"🔍 Scan & Connect"** button
2. App searches for devices starting with: YS, LO, or TL
3. When found, automatically connects
4. Status shows: "Connected! Ready to send commands."

## Command Examples

### Time Synchronization
**Purpose:** Sync the display card's clock with your phone

**Steps:**
1. Ensure device is connected
2. Tap **"🕒 Sync Time"**
3. Status shows: "Time sync sent successfully!"

**Use Case:** Run this after connecting to ensure time-based features work correctly.

---

### Power Control

#### Power ON
**Purpose:** Turn on the display card

**Steps:**
1. Tap **"🔌 Power ON"**
2. Display card powers on
3. Status: "Power ON sent successfully!"

#### Power OFF
**Purpose:** Turn off the display card to save power

**Steps:**
1. Tap **"⛔ Power OFF"**
2. Display card powers off
3. Status: "Power OFF sent successfully!"

**Note:** The display card may also auto-power-off based on its internal settings.

---

### Send Image

**Purpose:** Display a custom image on the display card

**Steps:**
1. Tap **"🖼️ Send Image"**
2. Grant photo permissions if prompted
3. Select image from gallery
4. App processes: resize to 64×64, convert to BMP24
5. Sends to display card
6. Image appears on display

**Supported Formats:**
- ✅ JPEG (.jpg, .jpeg)
- ✅ PNG (.png)
- ✅ GIF (.gif) - animated GIFs supported!

**Tips:**
- Square images work best (they resize to 64×64)
- Avoid very complex images (display is small)
- GIFs will animate on the display card

**Example Workflow:**
```
User taps "Send Image"
  → Selects photo from gallery
  → App shows preview
  → Status: "Processing image..."
  → Status: "Converting and sending image..."
  → Status: "Image sent successfully! Program ID: 1"
  → Image displays on card
```

---

### Get Device Info

**Purpose:** Retrieve technical information about the display card

**Steps:**
1. Tap **"🔎 Get Device Info"**
2. Status: "Requesting device info..."
3. Wait for response (appears in status and console)
4. Device info includes:
   - Model number
   - Firmware version
   - Hardware specs
   - Other capabilities

**Use Case:** Troubleshooting, verifying device capabilities

---

### Get Screen Points

**Purpose:** Check the display resolution

**Steps:**
1. Tap **"📐 Get Screen Points"**
2. Status: "Requesting screen points..."
3. Response shows screen dimensions
4. Example: "Screen: 64 × 64 (4096 points)"

**Use Case:** Verify display size before sending custom graphics

---

## Advanced Usage

### Sending Multiple Images

You can send multiple images in sequence. Each gets a unique Program ID:

```
First image  → Program ID: 1
Second image → Program ID: 2
Third image  → Program ID: 3
...
```

The display card can store multiple programs and switch between them.

### Sending Animated GIFs

1. Select a GIF file from your gallery
2. App automatically detects it's a GIF
3. Sends with special GIF encoding
4. GIF plays on display card

**Tips for GIFs:**
- Keep frame count reasonable (< 20 frames)
- Simple animations work better
- File size impacts transfer time

### Monitoring Notifications

The app listens for notifications from the display card. Check the status bar for:
- Acknowledgments (command received)
- Device responses (info, errors)
- Status updates

**Example Notifications:**
```
"Notification: aa 55 03 01 00 02 05"  ← ACK received
"Notification: aa 55 10 02 ..."       ← Device info response
```

## Troubleshooting Common Scenarios

### Scenario 1: "Connection error: Device not found"
**Solution:**
1. Check device is powered on
2. Ensure device name starts with YS, LO, or TL
3. Move closer to device
4. Enable Bluetooth on phone
5. Try scanning again

### Scenario 2: "Image send error: Device not connected"
**Solution:**
1. Check connection status at top
2. If disconnected, tap "Scan & Connect"
3. Wait for "Connected!" status
4. Try sending image again

### Scenario 3: Image doesn't appear on display
**Possible Causes:**
- Display is powered off → Send Power ON command
- Transfer incomplete → Check connection, try again
- Wrong format → Ensure JPG/PNG/GIF
- Device memory full → Clear device or use new Program ID

### Scenario 4: Permissions denied
**Solution:**
- iOS: Settings → BLE Display Card → Enable all permissions
- Android: Settings → Apps → BLE Display Card → Permissions → Enable all

### Scenario 5: App crashes on image selection
**Solution:**
- Grant photo permissions
- Try selecting different image
- Check image isn't corrupted
- Restart app

## Best Practices

### 1. Always Sync Time First
After connecting, run Time Sync to ensure time-based features work:
```
Connect → Sync Time → Use other features
```

### 2. Power Management
- Turn off display when not in use
- Power on before sending images
- Device may auto-sleep to save battery

### 3. Image Optimization
- Use square images (1:1 aspect ratio)
- Pre-resize to 64×64 for faster upload
- Compress images to reduce file size
- High contrast images display better

### 4. Connection Stability
- Stay within Bluetooth range (~10 meters)
- Avoid interference from other devices
- Keep phone's Bluetooth on
- Reconnect if commands stop working

### 5. Testing New Features
1. Get device info first
2. Check screen points
3. Test with simple image
4. Try more complex images/GIFs

## Example Session

Here's a complete typical session:

```
1. Launch app
   Status: "Ready to scan. Tap 'Scan & Connect' to begin."

2. Tap "Scan & Connect"
   Status: "Scanning for BLE display cards..."
   Status: "Found device: YS-Display123. Connecting..."
   Status: "Connected! Ready to send commands."

3. Tap "Sync Time"
   Status: "Sending time sync..."
   Status: "Time sync sent successfully!"

4. Tap "Power ON"
   Status: "Sending power ON..."
   Status: "Power ON sent successfully!"

5. Tap "Get Device Info"
   Status: "Requesting device info..."
   Status: "Notification: ..." (device info appears)

6. Tap "Send Image"
   → Select photo
   Status: "Processing image..."
   Status: "Converting and sending image..."
   Status: "Image sent successfully! Program ID: 1"
   → Image appears on display card

7. Tap "Power OFF"
   Status: "Sending power OFF..."
   Status: "Power OFF sent successfully!"
   → Display turns off

8. Tap "Disconnect"
   Status: "Disconnected. Ready to scan again."
```

## Command Reference Quick Guide

| Button | Command | Purpose | Notes |
|--------|---------|---------|-------|
| 🔍 Scan & Connect | Connect | Find and connect to device | Auto-scans for YS/LO/TL |
| 🕒 Sync Time | Time Sync | Sync device clock | Run after connecting |
| 🔌 Power ON | Power Control | Turn display on | Required before showing images |
| ⛔ Power OFF | Power Control | Turn display off | Saves battery |
| 🖼️ Send Image | Image Upload | Display custom image | Supports JPG/PNG/GIF |
| 🔎 Get Device Info | Query | Retrieve device specs | Check firmware, model |
| 📐 Get Screen Points | Query | Get display size | Usually 64×64 |
| 🔌 Disconnect | Disconnect | Close BLE connection | Clean shutdown |

---

**Happy displaying! 🎨✨**

