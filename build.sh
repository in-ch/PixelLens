#!/usr/bin/env bash
#
# PixelLens build script
# Minifies the JS in extension/ (.min.js), then packages it into a zip for Chrome Web Store submission.
#
# Usage:
#   ./build.sh
#
# Requirements: node / npx (esbuild runs automatically via npx)
#
set -euo pipefail

# Paths relative to the script location (works no matter where you run it from)
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$ROOT_DIR/extension"
OUT_DIR="$ROOT_DIR/store"
DIST_DIR="$ROOT_DIR/dist"
MANIFEST="$SRC_DIR/manifest.json"

# Extract name / version from manifest.json
NAME=$(grep -o '"name"[[:space:]]*:[[:space:]]*"[^"]*"' "$MANIFEST" | head -1 | sed 's/.*"name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/' | tr '[:upper:]' '[:lower:]')
VERSION=$(grep -o '"version"[[:space:]]*:[[:space:]]*"[^"]*"' "$MANIFEST" | head -1 | sed 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/')

if [[ -z "$NAME" || -z "$VERSION" ]]; then
  echo "✗ Failed to read name/version from manifest.json." >&2
  exit 1
fi

ZIP_NAME="${NAME}-${VERSION}.zip"
ZIP_PATH="$OUT_DIR/$ZIP_NAME"

echo "▶ Build started: $NAME v$VERSION"

# 1) Reset the build directory
rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR" "$OUT_DIR"

# 2) Copy static resources (icons, etc.). JS / manifest are handled separately below
find "$SRC_DIR" -maxdepth 1 -type f \
  ! -name "*.js" \
  ! -name "manifest.json" \
  ! -name "README.md" \
  ! -name "*.profraw" \
  ! -name ".DS_Store" \
  -exec cp {} "$DIST_DIR/" \;

# 3) Minify JS (.js -> .min.js)
#    Since background.js injects 'content.js', rewrite the reference to .min.js before minifying.
echo "  • minify: background.js -> background.min.js"
TMP_BG="$DIST_DIR/.background.src.js"
sed "s/content\.js/content.min.js/g" "$SRC_DIR/background.js" > "$TMP_BG"
npx --yes esbuild "$TMP_BG" --minify --outfile="$DIST_DIR/background.min.js"
rm -f "$TMP_BG"

echo "  • minify: content.js -> content.min.js"
npx --yes esbuild "$SRC_DIR/content.js" --minify --outfile="$DIST_DIR/content.min.js"

# 4) Rewrite the background.js reference in manifest.json to .min.js and copy it
sed "s/background\.js/background.min.js/g" "$MANIFEST" > "$DIST_DIR/manifest.json"

# 5) Package into zip
rm -f "$ZIP_PATH"
cd "$DIST_DIR"
zip -r -q "$ZIP_PATH" . -x "*.DS_Store"

echo "✓ Done: $ZIP_PATH"
echo "  Size: $(du -h "$ZIP_PATH" | cut -f1)"
