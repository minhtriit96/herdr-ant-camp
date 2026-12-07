#!/bin/sh
# Installs Ant Camp into Herdr App (macOS / Linux): real copies, never links.
set -eu
REPO=$(cd "$(dirname "$0")/.." && pwd)
HOME_DIR=${HERDR_APP_HOME:-"$HOME/.config/herdr-app"}
[ -d "$HOME_DIR" ] || { echo "Herdr App home not found at $HOME_DIR (start Herdr App once first)." >&2; exit 1; }
mkdir -p "$HOME_DIR/layouts" "$HOME_DIR/themes" "$HOME_DIR/mods"
cp "$REPO/layouts/Ant-Camp.json" "$HOME_DIR/layouts/"
[ -f "$REPO/layouts/Ant-Camp.png" ] && cp "$REPO/layouts/Ant-Camp.png" "$HOME_DIR/layouts/"
cp "$REPO"/themes/Ant-Camp*.json "$HOME_DIR/themes/"
rm -rf "$HOME_DIR/mods/ant-camp"
cp -R "$REPO/mods/ant-camp" "$HOME_DIR/mods/ant-camp"
if ! grep -q '"layout:Ant-Camp"' "$HOME_DIR/keys.json" 2>/dev/null; then
  echo "Add this section to $HOME_DIR/keys.json for ctrl-shift-j (toggle the forest):"
  cat "$REPO/keys.json"
fi
herdr-app check "$HOME_DIR/mods/ant-camp"
herdr-app do layout.switch '{"name":"Ant-Camp"}'
echo "Ant Camp installed. ctrl-shift-l switches layouts."
