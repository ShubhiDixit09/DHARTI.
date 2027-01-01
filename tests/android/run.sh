#!/usr/bin/env bash
# Installs the app on a running emulator and uses it against a local server. Needs adb, node and uvicorn.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP=gov.in.morth.dharti

python -m uvicorn backend.main:app --port 8000 > server.log 2>&1 &
SERVER=$!
trap 'kill $SERVER; adb logcat -d -s DHARTI:E AndroidRuntime:E | tail -40' EXIT
timeout 60 bash -c 'until curl -sf http://localhost:8000/api/health > /dev/null; do sleep 1; done'

adb reverse tcp:8000 tcp:8000
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
# The prompt itself is for a person; here the answer is given in advance.
adb shell pm grant "$APP" android.permission.ACCESS_FINE_LOCATION
adb shell pm grant "$APP" android.permission.ACCESS_COARSE_LOCATION
adb emu geo fix 77.7066 13.1986
adb logcat -c
adb shell am start -W -n "$APP/.MainActivity"
sleep 15
adb forward tcp:9222 "localabstract:webview_devtools_remote_$(adb shell pidof "$APP" | tr -d '\r')"
adb exec-out screencap -p > emulator-start.png
node tests/android/check.js
adb exec-out screencap -p > emulator-case.png

# Screens must come from the app itself and only data from the server.
if grep -E '"GET /(index.html|js/|css/)' server.log; then
  echo "The app fetched screen files from the server."
  exit 1
fi
