#!/usr/bin/env bash
set -euo pipefail

# Release helper for the `nepali-*-pro-max` packages.
#
# Usage:
#   ./scripts/release.sh initial          # first publish at current version
#   ./scripts/release.sh patch            # x.y.z → x.y.(z+1)
#   ./scripts/release.sh minor            # x.y.z → x.(y+1).0
#   ./scripts/release.sh major            # x.y.z → (x+1).0.0
#   ./scripts/release.sh check [TYPE]     # preflight checks only (default patch)
#
# Workflow for `patch | minor | major`:
#   1. clean-tree + branch + npm-login + name + next-version checks
#   2. typecheck + test + build
#   3. npm version <bump>     (creates commit + tag)
#   4. npm publish
#   5. git push --follow-tags
#
# Workflow for `initial`:
#   1. clean-tree + branch + npm-login + name-available + version-not-yet-published
#   2. typecheck + test + build
#   3. npm publish            (no version bump — uses current package.json)
#   4. git tag v$VERSION && git push origin v$VERSION
#
# `check` runs the preflight checks for a given target without doing anything:
#   ./scripts/release.sh check          # check patch
#   ./scripts/release.sh check minor    # check minor
#   ./scripts/release.sh check initial  # check first-publish readiness

ACTION="${1:-}"
SUB="${2:-}"
case "$ACTION" in
  initial|patch|minor|major) ;;
  check)
    SUB="${SUB:-patch}"
    case "$SUB" in
      initial|patch|minor|major) ;;
      *)
        echo "Usage: $0 check <initial|patch|minor|major>" >&2
        exit 1
        ;;
    esac
    ;;
  *)
    cat >&2 <<EOF
Usage: $0 <initial|patch|minor|major|check [<initial|patch|minor|major>]>

  initial   first publish at the current package.json version
  patch     bump x.y.z → x.y.(z+1) and publish
  minor     bump x.y.z → x.(y+1).0 and publish
  major     bump x.y.z → (x+1).0.0 and publish
  check     run preflight checks only (no publish)
EOF
    exit 1
    ;;
esac

cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)"

if [[ ! -f package.json ]]; then
  echo "✗ package.json not found in $(pwd)." >&2
  exit 1
fi

# ---------- preflight helpers ----------

require_clean_tree() {
  if [[ -n "$(git status --porcelain 2>/dev/null)" ]]; then
    echo "✗ Working tree not clean. Commit or stash first." >&2
    git status --short >&2
    exit 1
  fi
  echo "  ✓ tree clean"
}

require_main_branch() {
  local BRANCH
  BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '')"
  if [[ "$BRANCH" != "main" && "$BRANCH" != "master" ]]; then
    echo "✗ Not on main/master (currently on $BRANCH)." >&2
    exit 1
  fi
  echo "  ✓ on $BRANCH"
}

require_npm_login() {
  if ! npm whoami >/dev/null 2>&1; then
    echo "✗ Not logged in to npm. Run 'npm login'." >&2
    exit 1
  fi
  echo "  ✓ npm login: $(npm whoami)"
}

next_version() {
  local current="$1" bump="$2"
  IFS='.' read -r MAJOR MINOR PATCH <<< "$current"
  case "$bump" in
    patch) echo "$MAJOR.$MINOR.$((PATCH + 1))" ;;
    minor) echo "$MAJOR.$((MINOR + 1)).0" ;;
    major) echo "$((MAJOR + 1)).0.0" ;;
    initial) echo "$current" ;;
  esac
}

# ---------- gather state ----------

NAME="$(node -p "require('./package.json').name")"
CURRENT="$(node -p "require('./package.json').version")"

EFFECTIVE_BUMP="$ACTION"
if [[ "$ACTION" == "check" ]]; then
  EFFECTIVE_BUMP="$SUB"
fi
NEXT="$(next_version "$CURRENT" "$EFFECTIVE_BUMP")"

echo
echo "→ $NAME @ $(pwd)"
echo "→ current: $CURRENT  →  next: $NEXT  ($EFFECTIVE_BUMP)"
echo

# ---------- preflight checks ----------

echo "Preflight checks:"
require_clean_tree
require_main_branch
require_npm_login

if npm view "$NAME@$NEXT" version >/dev/null 2>&1; then
  echo "✗ $NAME@$NEXT already exists on npm." >&2
  exit 1
fi
echo "  ✓ $NAME@$NEXT not yet published"

# For an `initial` publish, the package name itself must be unclaimed.
if [[ "$EFFECTIVE_BUMP" == "initial" ]]; then
  if npm view "$NAME" version >/dev/null 2>&1; then
    echo "✗ $NAME already exists on npm. Use 'patch'/'minor'/'major' instead of 'initial'." >&2
    exit 1
  fi
  echo "  ✓ name '$NAME' is available"
fi

if [[ "$ACTION" == "check" ]]; then
  echo
  echo "✓ All preflight checks passed for '$EFFECTIVE_BUMP'. (No action taken.)"
  exit 0
fi

# ---------- run build + tests before any publish ----------

echo
echo "→ Running typecheck + tests + build..."
npm run typecheck
npm test
npm run build

# ---------- publish ----------

if [[ "$ACTION" == "initial" ]]; then
  echo
  echo "→ Publishing $NAME@$CURRENT (initial)..."
  npm publish
  git tag "v$CURRENT"
  git push origin "v$CURRENT"
  echo "✓ Published $NAME@$CURRENT and pushed tag v$CURRENT"
else
  # patch / minor / major
  NEW_VERSION="$(npm version "$ACTION")"      # e.g. "v1.0.1"
  NEW_VERSION="${NEW_VERSION#v}"
  echo
  echo "→ Bumped to v$NEW_VERSION; publishing..."
  npm publish
  git push --follow-tags
  echo "✓ Published $NAME@$NEW_VERSION and pushed commit + tag"
fi
