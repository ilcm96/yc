#!/bin/bash
# Installs the latest YC release. Later releases come through the app's built-in updater.
#   curl -fsSL https://raw.githubusercontent.com/ilcm96/yc/main/scripts/yc/install.sh | bash
set -euo pipefail

REPOSITORY="${YC_UPDATE_REPOSITORY:-ilcm96/yc}"
RELEASE_API="https://api.github.com/repos/$REPOSITORY/releases/latest"
APP="/Applications/YC.app"
BACKUP="/Applications/YC.app.old"
# SHA-1 of the yc Code Signing certificate; a build signed by anything else is refused.
CERT_LEAF="711d1749806a79290a5cab74f51a72c16fc9c0e3"

# Another app with YC's bundle id would take over t3code:// links, including sign-in callbacks.
for app in /Applications/*.app; do
  [[ "$app" == "$APP" ]] && continue
  if [[ "$(defaults read "$app/Contents/Info" CFBundleIdentifier 2>/dev/null)" == com.t3tools.t3code ]]; then
    echo "Remove $app first. Its data in ~/.t3 stays and YC uses it." >&2
    exit 1
  fi
done

if pgrep -xq YC; then
  echo "Quit YC and run this again." >&2
  exit 1
fi

release=$(curl -fsSL --retry 2 -H 'Accept: application/vnd.github+json' "$RELEASE_API")
latest=$(jq -r '.tag_name' <<<"$release")
latest=${latest#v}
asset_url=$(jq -r '[.assets[] | select(.name | endswith("-arm64.zip"))][0].browser_download_url // empty' <<<"$release")
digest=$(jq -r '[.assets[] | select(.name | endswith("-arm64.zip"))][0].digest // empty' <<<"$release")
if [[ -z "$asset_url" || "$digest" != sha256:* ]]; then
  echo "Release $latest has no arm64 zip with a sha256 digest." >&2
  exit 1
fi

staging=$(mktemp -d)
trap 'rm -rf "$staging"' EXIT
curl -fsSL --retry 2 -o "$staging/YC.zip" "$asset_url"
if [[ "$(shasum -a 256 "$staging/YC.zip" | cut -d' ' -f1)" != "${digest#sha256:}" ]]; then
  echo "The downloaded zip does not match the release digest." >&2
  exit 1
fi

ditto -x -k "$staging/YC.zip" "$staging/unpacked"
new_app="$staging/unpacked/YC.app"
if ! codesign --verify --deep --strict -R "=certificate leaf = H\"$CERT_LEAF\"" "$new_app"; then
  echo "The downloaded app is not signed with the yc certificate." >&2
  exit 1
fi

rm -rf "$BACKUP"
[[ -e "$APP" ]] && mv "$APP" "$BACKUP"
if ! ditto "$new_app" "$APP"; then
  rm -rf "$APP"
  [[ -e "$BACKUP" ]] && mv "$BACKUP" "$APP"
  echo "Could not install YC into /Applications." >&2
  exit 1
fi
rm -rf "$BACKUP"
echo "Installed YC $latest. The app updates itself from now on."
