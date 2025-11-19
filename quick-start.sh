#!/bin/bash

# 🚀 Quick Start Script for Daily Development
# Fast startup once the project is stable

echo "🚀 Quick Starting Expo Dev Client..."

# Kill any existing processes
killall -9 node 2>/dev/null || true

# Move to project root
cd ~/Documents/ble-react-test

# Start Metro and build for device
echo "📱 Starting Metro server..."
npx expo start --dev-client --port 8081 &
METRO_PID=$!

# Wait for Metro to start
sleep 3

echo "🔨 Building for iOS device..."
npx expo run:ios --device "00008140-000C35C2368B001C" || npx expo run:ios --device "Sarthak's iPhone"

echo "✅ Quick start complete! App should be running on your iPhone."
echo "🌐 Metro server running on: http://localhost:8081"
