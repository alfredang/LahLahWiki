#!/bin/zsh
# Mac builds of LahLah Wiki.
#
#   scripts/package_mac.sh            build, sign with Developer ID, notarize, staple:
#                                     dist/LahLah-Wiki-mac.dmg opens on any Mac without warnings
#   scripts/package_mac.sh install    install the app from that DMG in /Applications. Always the
#                                     Developer ID build: a stable signature keeps the microphone
#                                     and Accessibility permissions across updates.
#
# Needs .env (ASC_KEY_ID, ASC_ISSUER_ID) and dist/signing (profiles: scripts/make_profiles.py).
# The app is built unsigned and signed here, because Xcode on this Mac has no Apple ID.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:$PATH"
# By SHA-1: an older, unusable Developer ID certificate has the same name.
ID="${MAC_SIGN_ID:-556D9C3C4A651A3F8A19EB6700D6957A2A040AB2}"
DMG=dist/LahLah-Wiki-mac.dmg
APP="build/ddr/Build/Products/Release/LahLah Wiki.app"
set -a; source ./.env; set +a

if [ "${1:-}" = install ]; then
  [ -f "$DMG" ] || { echo "Build the DMG first: scripts/package_mac.sh"; exit 1; }
  osascript -e 'quit app id "com.tertiaryinfotech.markdownapp"' || true
  sleep 2
  MOUNT=$(hdiutil attach -nobrowse -readonly "$DMG" | grep -o '/Volumes/.*')
  rm -rf "/Applications/LahLah Wiki.app"
  ditto "$MOUNT/LahLah Wiki.app" "/Applications/LahLah Wiki.app"
  hdiutil detach "$MOUNT" >/dev/null
  codesign --verify --deep --strict "/Applications/LahLah Wiki.app"
  echo "Installed /Applications/LahLah Wiki.app"
  exit 0
fi

SIGNING="$HOME/.config/tertiary/ios-signing/keychain.pass"
[ -r "$SIGNING" ] && security unlock-keychain -p "$(cat "$SIGNING")" "$HOME/Library/Keychains/tia-signing.keychain-db"

mkdir -p build dist
xcodegen generate >/dev/null
rm -rf "$APP"
xcodebuild -project MarkdownVault.xcodeproj -scheme MarkdownVault -configuration Release \
  -destination 'generic/platform=macOS' -derivedDataPath build/ddr -skipMacroValidation \
  CODE_SIGNING_ALLOWED=NO build > build/mac.log 2>&1 || { grep -E 'error:' build/mac.log; exit 1; }

# The app must look for Sparkle where it is, or it stops at launch (dyld: Library not loaded).
otool -l "$APP/Contents/MacOS/LahLah Wiki" | grep '@executable_path/../Frameworks' >/dev/null \
  || { echo "The app would not find Sparkle: check LD_RUNPATH_SEARCH_PATHS in project.yml"; exit 1; }

# The iCloud entitlement needs the Developer ID profile inside the app; without it macOS kills
# the app at launch.
ENT=build/devid.entitlements
cp dist/signing/mac.entitlements "$ENT"
cp dist/signing/LahLahWiki_DeveloperID.provisionprofile "$APP/Contents/embedded.provisionprofile"
# Sparkle's own programs first, from the inside out: notarization refuses anything not signed by us.
SPARKLE="$APP/Contents/Frameworks/Sparkle.framework"
for part in XPCServices/Downloader.xpc XPCServices/Installer.xpc Autoupdate Updater.app; do
  codesign --force --options runtime --timestamp --preserve-metadata=entitlements --sign "$ID" "$SPARKLE/Versions/B/$part"
done
codesign --force --options runtime --timestamp --sign "$ID" "$SPARKLE"
codesign --force --options runtime --timestamp --entitlements "$ENT" --sign "$ID" "$APP"
codesign --verify --deep --strict "$APP"

STAGE=build/dmg
rm -rf "$STAGE" && mkdir -p "$STAGE"
ditto "$APP" "$STAGE/LahLah Wiki.app"
ln -s /Applications "$STAGE/Applications"
hdiutil create -volname "LahLah Wiki" -srcfolder "$STAGE" -ov -format UDZO "$DMG" >/dev/null
codesign --force --sign "$ID" --timestamp "$DMG"

xcrun notarytool submit "$DMG" --key "$HOME/.appstoreconnect/private_keys/AuthKey_$ASC_KEY_ID.p8" \
  --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" --wait
xcrun stapler staple "$DMG"
spctl -a -vv -t open --context context:primary-signature "$DMG"

# What installed apps read to update themselves. It belongs on the same release as the DMG, tagged v<version>, and
# the DMG must not change after this: the signature is of this exact file.
scripts/make_appcast.sh "LahLah Wiki" lahlahwikiapp "$APP" "$DMG"
