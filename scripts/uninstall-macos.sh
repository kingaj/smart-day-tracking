#!/bin/bash
# Removes the login item and the launcher app. Your goals and history are
# untouched — they live in the browser, not in these files.
set -euo pipefail

LABEL="com.discipline.tracker"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

launchctl bootout "gui/$UID/$LABEL" 2>/dev/null || launchctl unload "$PLIST" 2>/dev/null || true
rm -f "$PLIST"
rm -rf "$PROJECT_DIR/Discipline.app"

echo "✓ Login item removed. Your goals and history are safe in the browser."
echo "  To remove the app icon itself, uninstall it from your browser's app list."
