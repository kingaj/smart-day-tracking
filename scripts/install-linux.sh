#!/bin/bash
#
# Linux equivalent of scripts/install-macos.sh: builds the app and registers a
# systemd *user* service so the tracker is always served at localhost:5173.
# No root required, and nothing is exposed to the network.
set -euo pipefail

PORT="${PORT:-5173}"
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
UNIT_DIR="$HOME/.config/systemd/user"
UNIT="$UNIT_DIR/discipline.service"
NODE_BIN="$(command -v node || true)"

if [ -z "$NODE_BIN" ]; then
  echo "✗ Node.js not found on PATH. Install Node 20+ and run this again."
  exit 1
fi

if ! command -v systemctl >/dev/null; then
  echo "✗ systemd not available. Run 'npm run serve' manually, or add"
  echo "  '$NODE_BIN $PROJECT_DIR/server/serve.mjs' to your desktop's startup apps."
  exit 1
fi

echo "→ Building the production app…"
cd "$PROJECT_DIR"
[ -d node_modules ] || npm install
npm run build

mkdir -p "$UNIT_DIR"
cat > "$UNIT" <<UNIT_EOF
[Unit]
Description=Discipline daily goal tracker
After=network.target

[Service]
Type=simple
Environment=PORT=$PORT
WorkingDirectory=$PROJECT_DIR
ExecStart=$NODE_BIN $PROJECT_DIR/server/serve.mjs
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
UNIT_EOF

systemctl --user daemon-reload
systemctl --user enable --now discipline.service

# Keep serving after logout too (optional, ignored if not permitted).
loginctl enable-linger "$USER" 2>/dev/null || true

echo "→ Waiting for the server…"
for _ in $(seq 1 40); do
  if curl -fs -o /dev/null "http://localhost:$PORT/"; then
    echo "✓ Running at http://localhost:$PORT (and it will start again at every login)"
    command -v xdg-open >/dev/null && xdg-open "http://localhost:$PORT" >/dev/null 2>&1 || true
    exit 0
  fi
  sleep 0.25
done

echo "✗ The server did not come up. Check: systemctl --user status discipline"
exit 1
