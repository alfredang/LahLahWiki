#!/bin/zsh
# Runs the UI tests on a simulator and, on the way, takes the App Store screenshots there:
#   scripts/ios_screenshots.sh <simulator UDID> <iphone|ipad>
# iPhone 17 Pro Max gives 1320x2868 and iPad Pro 13-inch 2064x2752, the sizes the store asks for.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:$PATH"
mkdir -p screenshots/store build
DEMO="$(mktemp -d)/LahLah Wiki"
scripts/demo/make_demo_library.py "$DEMO" >/dev/null
xcodegen generate >/dev/null
xcrun simctl bootstatus "$1" -b >/dev/null
xcrun simctl status_bar "$1" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
xcrun simctl uninstall "$1" com.tertiaryinfotech.markdownapp 2>/dev/null || true
TEST_RUNNER_DEMO_LIBRARY="$DEMO" TEST_RUNNER_SHOTS="$PWD/screenshots/store/$2" \
  xcodebuild test -project MarkdownVault.xcodeproj -scheme MarkdownVault -destination "id=$1" -derivedDataPath build/ddsim \
  -skipMacroValidation -parallel-testing-enabled NO -retry-tests-on-failure -test-iterations 4 ${ONLY:+-only-testing:"WikiUITests/WikiUITests/$ONLY"} > "build/uitest-$2.log" 2>&1 && ok=0 || ok=1
grep -E "Test Case .*(passed|failed|skipped)|error:" "build/uitest-$2.log" | sort -u || true
exit $ok
