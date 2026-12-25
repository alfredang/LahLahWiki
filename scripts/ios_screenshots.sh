#!/bin/zsh
# App Store screenshots from a simulator: scripts/ios_screenshots.sh <simulator UDID> <prefix>
# Needs a Debug simulator build in build/ddsim and the demo library in $DEMO.
set -euo pipefail
cd "$(dirname "$0")/.."
D=$1; OUT="screenshots/store/$2"; B=com.tertiaryinfotech.markdownapp
mkdir -p screenshots/store
xcrun simctl bootstatus "$D" -b >/dev/null
xcrun simctl status_bar "$D" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
xcrun simctl install "$D" "build/ddsim/Build/Products/Debug-iphonesimulator/LahLah Wiki.app"
DOCS="$(xcrun simctl get_app_container "$D" $B data)/Documents"
rm -rf "$DOCS/Demo"; mkdir -p "$DOCS/Demo"; ditto "$DEMO" "$DOCS/Demo/LahLah Wiki"
shot() {   # <number> <light|dark> [page]
  xcrun simctl terminate "$D" $B 2>/dev/null || true
  xcrun simctl launch "$D" $B -debugLibrary "$DOCS/Demo/LahLah Wiki" -appearance.theme "$2" ${3:+-debugSelect "$3"} >/dev/null
  sleep "${WAIT:-14}"
  xcrun simctl io "$D" screenshot "$OUT-$1.png" 2>/dev/null
}
shot warmup light
shot 1 light "Linear Algebra/01 Eigenvalues/eigenvectors.html"
shot 2 light
shot 3 dark "Linear Algebra/01 Eigenvalues/spectral-theorem.html"
shot 4 light "Linear Algebra/index.html"
rm -f "$OUT-warmup.png"
ls "$OUT"-*.png
