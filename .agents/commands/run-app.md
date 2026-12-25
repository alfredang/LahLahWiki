---
description: Build, install to /Applications, and launch LahLah Wiki (macOS)
---

Build (per build-app), then install and launch:

1. `osascript -e 'quit app "LahLah Wiki"'`
2. `rm -rf "/Applications/LahLah Wiki.app" && cp -R "/tmp/mvbuild/Build/Products/Debug/LahLah Wiki.app" "/Applications/"`
3. `open "/Applications/LahLah Wiki.app"`
4. Optionally screenshot the window for verification with `screencapture -x -o -R"<x,y,w,h>" /tmp/app.png`.

Report install + launch status.
