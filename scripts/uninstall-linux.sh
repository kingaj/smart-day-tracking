#!/bin/bash
# Removes the systemd user service. Your goals and history live in the browser
# and are not touched.
set -euo pipefail

systemctl --user disable --now discipline.service 2>/dev/null || true
rm -f "$HOME/.config/systemd/user/discipline.service"
systemctl --user daemon-reload 2>/dev/null || true

echo "✓ Service removed. Your goals and history are safe in the browser."
