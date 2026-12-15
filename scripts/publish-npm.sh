#!/usr/bin/env bash
# Publish this package to the public npm registry, then repoint the market index
# at the npm artefact.
#
#   ./scripts/publish-npm.sh 123456        # 6-digit OTP from the authenticator
#   ./scripts/publish-npm.sh               # when the account has no 2FA on writes
#
# Stops on the first failure. Nothing is retried: a publish that fails halfway
# must be inspected by hand, because a repeated publish may 409 on the tarball.

set -euo pipefail
cd "$(dirname "$0")/.."

REGISTRY="https://registry.npmjs.org"
OTP="${1:-}"
NAME=$(node -p "require('./package.json').name")
VERSION=$(node -p "require('./package.json').version")

echo "== whoami"
npm whoami --registry="$REGISTRY"

echo "== version check: $NAME@$VERSION"
if npm view "$NAME@$VERSION" version --registry="$REGISTRY" >/dev/null 2>&1; then
  echo "$NAME@$VERSION already exists on npm; bump the version first" >&2
  exit 1
fi

echo "== tests"
npm test

echo "== publish"
if [ -n "$OTP" ]; then
  npm publish --access public --registry="$REGISTRY" --otp="$OTP"
else
  npm publish --access public --registry="$REGISTRY"
fi

echo "== verify remote"
npm view "$NAME@$VERSION" dist.tarball --registry="$REGISTRY"

echo "== repoint the market index at npm"
GITHUB_TOKEN="${GITHUB_TOKEN:-$(gh auth token 2>/dev/null || true)}" node scripts/build-index.mjs
npm run verify:index
git add docs/index.json
git commit -m "chore: index $NAME@$VERSION from npm"
git push
echo "done"