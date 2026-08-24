#!/bin/bash
#
# Makes Discipline behave like a normal Mac app:
#   • builds the production bundle
#   • registers a login item that keeps the local server running
#   • builds a double-clickable Discipline.app launcher
#
# After this, the desktop/Dock icon works on its own — no terminal, ever.
# Undo it all with: npm run app:uninstall
set -euo pipefail

LABEL="com.discipline.tracker"
PORT="${PORT:-5173}"
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG_DIR="$HOME/Library/Logs/Discipline"
NODE_BIN="$(command -v node || true)"

if [ -z "$NODE_BIN" ]; then
  echo "✗ Node.js not found on PATH. Install it from https://nodejs.org and run this again."
  exit 1
fi

echo "→ Building the production app…"
cd "$PROJECT_DIR"
[ -d node_modules ] || npm install
npm run build

mkdir -p "$HOME/Library/LaunchAgents" "$LOG_DIR"

echo "→ Registering the login item…"
cat > "$PLIST" <<PLIST_EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>$NODE_BIN</string>
    <string>$PROJECT_DIR/server/serve.mjs</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PORT</key>
    <string>$PORT</string>
  </dict>
  <key>WorkingDirectory</key>
  <string>$PROJECT_DIR</string>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>ProcessType</key>
  <string>Background</string>
  <key>StandardOutPath</key>
  <string>$LOG_DIR/server.log</string>
  <key>StandardErrorPath</key>
  <string>$LOG_DIR/server.log</string>
</dict>
</plist>
PLIST_EOF

# Replace any previous registration, tolerating both launchctl generations.
launchctl bootout "gui/$UID/$LABEL" 2>/dev/null || launchctl unload "$PLIST" 2>/dev/null || true
launchctl bootstrap "gui/$UID" "$PLIST" 2>/dev/null || launchctl load -w "$PLIST"

echo "→ Waiting for the server…"
for _ in $(seq 1 40); do
  if curl -fs -o /dev/null "http://localhost:$PORT/"; then
    echo "✓ Running at http://localhost:$PORT (and it will start again at every login)"
    bash "$PROJECT_DIR/scripts/build-app-bundle.sh"
    open "http://localhost:$PORT"
    exit 0
  fi
  sleep 0.25
done

echo "✗ The server did not come up. Check $LOG_DIR/server.log"
exit 1
