#!/bin/zsh
# Builds the iOS app once and signs it twice: build/export/LahLah Wiki.ipa for the App Store and,
# with "device", build/device/LahLah Wiki.app for a registered iPhone or iPad (needs the
# "LahLah Wiki Dev" profile), so a device check runs the code that is submitted.
#
# Archived unsigned, then given its real entitlements here: signing settings on the command line
# would reach the Swift packages, which don't take a provisioning profile.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:$PATH"
security unlock-keychain -p "$(cat ~/.config/tertiary/ios-signing/keychain.pass)" ~/Library/Keychains/tia-signing.keychain-db
xcodegen generate >/dev/null
ARCHIVE=build/ios.xcarchive
rm -rf "$ARCHIVE" build/export build/device
xcodebuild -project MarkdownVault.xcodeproj -scheme MarkdownVault -configuration Release -destination 'generic/platform=iOS' \
  -derivedDataPath build/ddios -archivePath "$ARCHIVE" -skipMacroValidation CODE_SIGNING_ALLOWED=NO archive > build/ios.log 2>&1 \
  || { grep -E 'error:' build/ios.log; exit 1; }
APP="$ARCHIVE/Products/Applications/LahLah Wiki.app"

entitlements() {   # <debuggable: true|false> <file>
  cat > "$2" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>application-identifier</key><string>GU9WTSTX9M.com.tertiaryinfotech.markdownapp</string>
<key>com.apple.developer.team-identifier</key><string>GU9WTSTX9M</string>
<key>get-task-allow</key><$1/>
<key>com.apple.developer.icloud-container-identifiers</key><array><string>iCloud.com.tertiaryinfotech.markdownapp</string></array>
<key>com.apple.developer.ubiquity-container-identifiers</key><array><string>iCloud.com.tertiaryinfotech.markdownapp</string></array>
<key>com.apple.developer.icloud-services</key><array><string>CloudDocuments</string></array>
</dict></plist>
P
}

if [ "${1:-}" = device ]; then
  mkdir -p build/device
  ditto "$APP" "build/device/LahLah Wiki.app"
  entitlements true build/device.entitlements
  cp dist/signing/LahLahWiki_iOS_Dev.mobileprovision "build/device/LahLah Wiki.app/embedded.mobileprovision"
  codesign --force --sign 615ECB64982A2FD71B34D779CD95C22F690C4DF9 --entitlements build/device.entitlements --generate-entitlement-der "build/device/LahLah Wiki.app"
fi

entitlements false build/store.entitlements
codesign --force --sign - --entitlements build/store.entitlements --generate-entitlement-der "$APP"
plutil -replace ApplicationProperties.Team -string GU9WTSTX9M "$ARCHIVE/Info.plist"
xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportPath build/export -exportOptionsPlist ExportOptions.plist > build/export.log 2>&1 \
  || { grep -E 'error' build/export.log; exit 1; }
ls -la build/export/*.ipa
