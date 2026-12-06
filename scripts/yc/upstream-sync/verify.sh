#!/usr/bin/env bash
# Checks a sync result before it becomes a PR: catalogs, format and lint, unused code, types, yc
# invariants, the personal feature tests, and the tests beside every file where yc's patch meets
# this sync's upstream changes. It runs every check even after a failure, so one log shows all of
# them. The PR's CI runs every suite afterwards.
# Run it during the merge (MERGE_HEAD is the tag) or after it, where the newest stable tag counts.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 1

failed=()
check() {
  echo "::group::$*"
  "$@" || failed+=("$*")
  echo "::endgroup::"
}

check vp run i18n:check
check vp check
check vp run knip:check
check vp run typecheck
check scripts/yc/check-invariants.sh

# The merge can bump Playwright past the browser installed for main; this is a no-op otherwise.
check node apps/web/node_modules/playwright/cli.js install --only-shell chromium

# A rebrand or a merge in a file that both sides changed most often breaks the tests beside it,
# like a test asserting on a message the rebrand renamed.
stable_tag() { git describe --tags --abbrev=0 --match 'v[0-9]*.[0-9]*.[0-9]*' --exclude '*-*' "$1"; }
if git rev-parse -q --verify MERGE_HEAD >/dev/null; then tag=MERGE_HEAD; else tag=$(stable_tag HEAD); fi
overlap=$(comm -12 <(git diff --name-only "$tag" | sort) \
  <(git diff --name-only "$(stable_tag "$tag^")" "$tag" | sort))
nearby=$(while IFS= read -r file; do
  # Mobile is outside yc's scope and runs its tests its own way; CI covers it.
  [[ $file =~ ^(apps|packages)/.*\.tsx?$ && $file != apps/mobile/* ]] || continue
  stem=${file%.tsx}
  stem=${stem%.ts}
  stem=${stem%.browser.test}
  stem=${stem%.test}
  for test in "$stem".test.ts "$stem".test.tsx "$stem".browser.test.tsx; do
    if [[ -f $test ]]; then echo "$test"; fi
  done
done <<<"$overlap")

tests=$( (grep -vE '^(#|$)' scripts/yc/upstream-sync/personal-tests.txt; echo "$nearby") | grep . | sort -u)
for package in $(sed -E 's#^([^/]+/[^/]+)/.*#\1#' <<<"$tests" | sort -u); do
  files=$(grep "^$package/" <<<"$tests" | sed "s#^$package/##")
  args=()
  [[ $package == apps/web ]] && args=(--project unit --project browser)
  # shellcheck disable=SC2086 # one argument per file
  check bash -c 'cd "$0" && exec vp test run "$@"' "$package" ${args[@]+"${args[@]}"} $files
done

if [[ ${#failed[@]} -gt 0 ]]; then
  printf '::error::verify.sh failed: %s\n' "${failed[@]}"
  exit 1
fi
