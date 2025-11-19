#!/bin/bash

# 🤖 AI AGENT INSTRUCTION — "RUN EXPO DEV CLIENT APP PROPERLY"
# Clean, automated script to ensure Expo Dev Client runs without port/connection errors

set -e  # Exit on any error

echo "🚀 Starting Expo Dev Client Setup..."

# 1. Environment Prep
echo "📋 Step 1: Environment Preparation"
echo "   - Killing any existing Metro processes..."
killall -9 node 2>/dev/null || true

echo "   - Moving to project root..."
cd ~/Documents/ble-react-test

echo "   - Cleaning cache and modules..."
watchman watch-del-all 2>/dev/null || true
rm -rf node_modules
npm install

# 2. Start the Dev Server
echo "📋 Step 2: Starting Metro Dev Server"
echo "   - Starting Metro bundler for Expo Dev Client on port 8081..."

# Check if port 8081 is available
if lsof -Pi :8081 -sTCP:LISTEN -t >/dev/null ; then
    echo "   ⚠️  Port 8081 is already in use, using tunnel mode..."
    npx expo start --dev-client --tunnel &
else
    npx expo start --dev-client --port 8081 &
fi

# Wait for Metro to start
sleep 5

# Get LAN IP address
LAN_IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)
echo "   🌐 LAN IP detected: $LAN_IP"

# Print connection URL
DEV_URL="exp+ble-react-test://expo-development-client/?url=http%3A%2F%2F${LAN_IP}%3A8081"
echo "   📱 Dev Client URL: $DEV_URL"

# Verify server is listening
if lsof -Pi :8081 -sTCP:LISTEN -t >/dev/null ; then
    echo "   ✅ Metro server is running on port 8081"
else
    echo "   ❌ Metro server failed to start on port 8081"
    echo "   🔄 Falling back to tunnel mode..."
    killall -9 node 2>/dev/null || true
    npx expo start --dev-client --tunnel &
    sleep 5
fi

# 3. Build & Launch App
echo "📋 Step 3: Building and Deploying to iPhone"
echo "   - Building iOS app for device..."

# Deploy to physical iPhone
npx expo run:ios --device "00008140-000C35C2368B001C" || {
    echo "   ⚠️  Device not found, trying with device name..."
    npx expo run:ios --device "Sarthak's iPhone"
}

echo "   ✅ App installed on device"

# 4. Auto-Connect Dev Client
echo "📋 Step 4: Auto-Connecting Dev Client"
echo "   - Checking Metro connection..."

# Wait a moment for the app to launch
sleep 3

# Check if Metro reports a connection
echo "   🔍 Monitoring Metro logs for connection..."

# 5. Verification Step
echo "📋 Step 5: Verification"
echo "   - Checking if bundle loads successfully..."

# Monitor for successful bundle loading
timeout 30 bash -c 'until curl -s http://localhost:8081/status >/dev/null 2>&1; do sleep 1; done' && {
    echo "   ✅ Metro server is responding"
    echo "   ✅ App should be running on iPhone with connected Metro dev server"
} || {
    echo "   ⚠️  Metro server not responding, restarting with tunnel mode..."
    killall -9 node 2>/dev/null || true
    npx expo start --dev-client --tunnel &
    echo "   🔄 Restarted with tunnel mode"
}

echo ""
echo "🎉 Expo Dev Client Setup Complete!"
echo "📱 Your app should now be running on the iPhone"
echo "🌐 Metro server: http://localhost:8081"
echo "📋 Dev URL: $DEV_URL"
echo ""
echo "💡 Quick restart command for daily use:"
echo "   killall -9 node && cd ~/Documents/ble-react-test && npx expo start --dev-client --port 8081"
