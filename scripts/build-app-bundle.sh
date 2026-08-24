#!/bin/bash
#
# Builds Discipline.app — a double-clickable launcher that starts the local
# server if it isn't already up, then opens the tracker. Useful as a manual
# fallback if you'd rather not have a login item running all the time.
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$PROJECT_DIR/Discipline.app"
PORT="${PORT:-5173}"
NODE_BIN="$(command -v node || echo /usr/local/bin/node)"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

cat > "$APP/Contents/Info.plist" <<PLIST_EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Discipline</string>
  <key>CFBundleDisplayName</key><string>Discipline</string>
  <key>CFBundleIdentifier</key><string>com.discipline.tracker.launcher</string>
  <key>CFBundleVersion</key><string>1.0.0</string>
  <key>CFBundleShortVersionString</key><string>1.0.0</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleExecutable</key><string>discipline</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>LSMinimumSystemVersion</key><string>11.0</string>
  <key>LSUIElement</key><true/>
</dict>
</plist>
PLIST_EOF

cat > "$APP/Contents/MacOS/discipline" <<LAUNCHER_EOF
#!/bin/bash
# GUI apps inherit a bare PATH, so node is referenced absolutely with fallbacks.
PORT=$PORT
PROJECT_DIR="$PROJECT_DIR"
for candidate in "$NODE_BIN" /opt/homebrew/bin/node /usr/local/bin/node "\$HOME/.volta/bin/node"; do
  if [ -x "\$candidate" ]; then NODE="\$candidate"; break; fi
done

# Already serving? Just open it.
if ! /usr/bin/curl -fsS -o /dev/null "http://localhost:\$PORT/" 2>/dev/null; then
  if [ -z "\${NODE:-}" ]; then
    /usr/bin/osascript -e 'display alert "Discipline" message "Node.js could not be found. Install it from nodejs.org, then open Discipline again."'
    exit 1
  fi
  if [ ! -d "\$PROJECT_DIR/dist" ]; then
    /usr/bin/osascript -e 'display alert "Discipline" message "The app has not been built yet. Run: npm run app:install"'
    exit 1
  fi
  PORT=\$PORT "\$NODE" "\$PROJECT_DIR/server/serve.mjs" >/dev/null 2>&1 &
  for _ in \$(seq 1 40); do
    /usr/bin/curl -fsS -o /dev/null "http://localhost:\$PORT/" && break
    sleep 0.25
  done
fi

/usr/bin/open "http://localhost:\$PORT"
LAUNCHER_EOF

chmod +x "$APP/Contents/MacOS/discipline"

# Turn the PWA icon into a proper .icns so the launcher looks like a real app.
ICON_SRC="$PROJECT_DIR/public/icons/icon-512.png"
if [ -f "$ICON_SRC" ] && command -v iconutil >/dev/null; then
  ICONSET="$(mktemp -d)/AppIcon.iconset"
  mkdir -p "$ICONSET"
  for size in 16 32 128 256 512; do
    sips -z $size $size "$ICON_SRC" --out "$ICONSET/icon_${size}x${size}.png" >/dev/null
    double=$((size * 2))
    sips -z $double $double "$ICON_SRC" --out "$ICONSET/icon_${size}x${size}@2x.png" >/dev/null
  done
  iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/AppIcon.icns"
  rm -rf "$(dirname "$ICONSET")"
fi

# Clear the quarantine flag so double-clicking doesn't trip Gatekeeper.
xattr -cr "$APP" 2>/dev/null || true
touch "$APP"

echo "✓ Built $APP"
