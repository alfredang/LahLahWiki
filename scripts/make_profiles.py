#!/usr/bin/env python3
"""Creates the app's provisioning profiles through the App Store Connect API and installs them.

Usage: scripts/make_profiles.py [--renew]   (reads the API key ids from the gitignored .env)

Keeps a profile that is still valid; --renew replaces it, e.g. after registering a device.

- "LahLah Wiki App Store"     iOS App Store, for ExportOptions.plist
- "LahLah Wiki Developer ID"  Mac outside the store, embedded by scripts/package_mac.sh: the
                              iCloud entitlement needs a profile, or macOS refuses to launch it.
- "LahLah Wiki Dev"           iPhones and iPads registered on the account, for device checks
"""
import base64, json, os, plistlib, subprocess, sys, urllib.error, urllib.parse, urllib.request

HOME = os.path.expanduser("~")
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
BUNDLE = "com.tertiaryinfotech.markdownapp"
ENV = {}
for line in open(os.path.join(ROOT, ".env")):
    if "=" in line and not line.startswith("#"):
        key, value = line.strip().split("=", 1)
        ENV[key] = value.strip().strip("\"'")
KID, ISS = ENV["ASC_KEY_ID"], ENV["ASC_ISSUER_ID"]
SIGNING = HOME + "/.config/tertiary/ios-signing/"
token = subprocess.check_output(
    ["swift", HOME + "/.claude/skills/asc-api-submit/scripts/asc_jwt.swift"], text=True,
    env={**os.environ, "ASC_KEY_ID": KID, "ASC_ISSUER_ID": ISS,
         "ASC_PRIVATE_KEY_PATH": f"{HOME}/.appstoreconnect/private_keys/AuthKey_{KID}.p8"}).strip()


def call(method, path, body=None):
    req = urllib.request.Request(
        "https://api.appstoreconnect.apple.com" + path, method=method,
        data=json.dumps(body).encode() if body else None,
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as res:
            raw = res.read()
            return res.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as err:
        raw = err.read()
        return err.code, json.loads(raw) if raw else {}


# Several certificates share a name, so pick ours by comparing the certificate itself.
_, certs = call("GET", "/v1/certificates?limit=200")
by_content = {base64.b64decode(c["attributes"]["certificateContent"]): c["id"] for c in certs["data"]}
_, found = call("GET", "/v1/bundleIds?limit=200&filter[identifier]=" + BUNDLE)
bundle_id = next(b["id"] for b in found["data"] if b["attributes"]["identifier"] == BUNDLE)

_, devices = call("GET", "/v1/devices?limit=200&filter[status]=ENABLED&filter[platform]=IOS")
for name, kind, cert, suffix, keep in [
    ("LahLah Wiki App Store", "IOS_APP_STORE", "dist.cer", ".mobileprovision", None),
    ("LahLah Wiki Developer ID", "MAC_APP_DIRECT", "devid.cer", ".provisionprofile", "LahLahWiki_DeveloperID"),
    ("LahLah Wiki Dev", "IOS_APP_DEVELOPMENT", "dev.cer", ".mobileprovision", "LahLahWiki_iOS_Dev"),
]:
    cert_id = by_content.get(open(SIGNING + cert, "rb").read())
    if not cert_id:
        raise SystemExit(f"{cert} is not on the developer account")
    _, old = call("GET", "/v1/profiles?filter[name]=" + urllib.parse.quote(name))
    old = [p for p in old.get("data", []) if p["attributes"]["name"] == name]
    valid = next((p for p in old if p["attributes"]["profileState"] == "ACTIVE"), None)
    if valid and "--renew" not in sys.argv:
        status, data = 200, {"data": valid}
    else:
        for profile in old:
            call("DELETE", "/v1/profiles/" + profile["id"])
        status, data = call("POST", "/v1/profiles", {"data": {
            "type": "profiles", "attributes": {"name": name, "profileType": kind},
        "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bundle_id}},
                          "certificates": {"data": [{"type": "certificates", "id": cert_id}]},
                          **({"devices": {"data": [{"type": "devices", "id": d["id"]} for d in devices["data"]]}}
                             if kind == "IOS_APP_DEVELOPMENT" else {})}}})
    if status >= 300:
        raise SystemExit(f"{name}: {status} {data['errors'][0].get('detail')}")
    content = base64.b64decode(data["data"]["attributes"]["profileContent"])
    plist = plistlib.loads(content[content.find(b"<?xml"):content.find(b"</plist>") + 8])
    for folder in ("Library/MobileDevice/Provisioning Profiles",
                   "Library/Developer/Xcode/UserData/Provisioning Profiles"):
        os.makedirs(f"{HOME}/{folder}", exist_ok=True)
        open(f"{HOME}/{folder}/{plist['UUID']}{suffix}", "wb").write(content)
    if keep:
        open(os.path.join(ROOT, "dist/signing", keep + suffix), "wb").write(content)
    print(name, "| iCloud:", plist["Entitlements"].get("com.apple.developer.icloud-container-identifiers"))
