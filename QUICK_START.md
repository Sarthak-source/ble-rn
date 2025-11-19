# 🚀 Quick Start Guide

## ⚡ Start in 3 Steps

### Step 1: Start the Server
```bash
npm start
```

### Step 2: Open on Your Phone
- Install **Expo Go** from App Store / Play Store
- Scan the QR code that appears in terminal

### Step 3: Use the App
1. Tap **"🔍 Scan & Connect"**
2. Wait for connection
3. Tap commands to control your display card!

---

## 📱 What You Can Do

| Button | What It Does |
|--------|--------------|
| 🔍 Scan & Connect | Find and connect to your BLE display card |
| 🕒 Sync Time | Set display's clock to match your phone |
| 🔌 Power ON | Turn the display on |
| ⛔ Power OFF | Turn the display off |
| 🖼️ Send Image | Upload a picture to show on display |
| 🔎 Get Device Info | View device specifications |
| 📐 Get Screen Points | Check display resolution (usually 64×64) |

---

## ⚠️ Important Notes

### Must Use Physical Device
❌ **Won't work:** iPhone/Android simulators  
✅ **Will work:** Real iPhone or Android phone

### Permissions Required
When prompted, allow:
- ✅ Bluetooth
- ✅ Location (Android only)
- ✅ Photos (when sending images)

### Device Names
The app looks for devices starting with:
- **YS** (e.g., "YS-Display123")
- **LO** (e.g., "LO-Card456")
- **TL** (e.g., "TL-Screen789")

---

## 🔧 Troubleshooting

### "Cannot find device"
1. Turn on Bluetooth on your phone
2. Make sure display card is powered on
3. Move closer to the device
4. Try scanning again

### "Permission denied"
1. iOS: Settings → BLE Display Card → Enable all
2. Android: Settings → Apps → BLE Display Card → Permissions → Enable all

### "Image won't upload"
1. Check device is connected (see status)
2. Make sure display is powered ON
3. Try a different image (JPG or PNG)
4. Ensure file isn't too large

---

## 💡 First Time Use

```
1. Launch app
   ↓
2. Grant permissions
   ↓
3. Tap "Scan & Connect"
   ↓
4. Wait for "Connected!"
   ↓
5. Tap "Sync Time"
   ↓
6. Tap "Power ON"
   ↓
7. Tap "Send Image"
   ↓
8. Select a photo
   ↓
9. Watch it appear on display! 🎉
```

---

## 📚 More Info

- **Detailed Setup**: See `SETUP.md`
- **Usage Examples**: See `USAGE_EXAMPLES.md`
- **Project Details**: See `PROJECT_SUMMARY.md`
- **General Info**: See `README.md`

---

## 🆘 Still Having Issues?

Check the console logs:
```bash
# The terminal where you ran "npm start"
# Look for errors or connection messages
```

Enable Debug Mode:
- Shake your phone
- Tap "Debug Remote JS"
- Open Chrome DevTools

---

## ✅ You're Ready!

Everything is set up and ready to go. Just run:

```bash
npm start
```

And start controlling your BLE display card! 🎨✨

---

**Quick Reference:**
- Start server: `npm start`
- Clear cache: `npm start -- --clear`
- Android device: `npm run android`
- iOS device: `npm run ios`

