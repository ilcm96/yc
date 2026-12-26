#!/usr/bin/env bash
# Fails when the tree undoes a yc guarantee that no type or test would catch. The built app's
# update feed is checked in yc.yml's build job instead.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

status=0
# Some files import the module as Analytics. DisabledAnalytics.layer and the like must not match.
if git grep -nE '(^|[^A-Za-z])Analytics(Service)?\.layer([^A-Za-z]|$)' -- apps/server/src ':!*.test.ts'; then
  echo "::error::The server provides the real AnalyticsService again; keep DisabledAnalytics.layer"
  status=1
fi
if ! git grep -q 'DisabledAnalytics.layer' -- apps/server/src/server.ts; then
  echo "::error::server.ts no longer provides DisabledAnalytics.layer"
  status=1
fi
if ! node scripts/yc/rebrand.ts --check; then
  echo '::error::A user-facing "T3 Code" label is back; run node scripts/yc/rebrand.ts'
  status=1
fi
exit "$status"
