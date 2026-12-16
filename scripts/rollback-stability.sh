#!/bin/sh
# From the repository root: sh scripts/rollback-stability.sh [--apply]
# Only reverts this release's app entry points. No DB change, commit or push.
set -eu
base=e833ac2ceb1ee4d267aff8ffb7471e0927dce6f6
git cat-file -e "$base^{commit}" || { echo "Fetch the release history first."; exit 1; }
git diff --quiet -- app.js index.html && git diff --cached --quiet -- app.js index.html || { echo "Local changes detected; stopping."; exit 1; }
grep -q 'app.js?v=20261217-stability1' index.html || { echo "Different release; stopping."; exit 1; }
for file in app.js index.html; do
  expected=$(case "$file" in app.js) echo a0dcd3c475dd38d0799d97cb08b4f65f0ad74ea1;; index.html) echo 656d02edaff648ae43c419e9da76d7bfe45411de;; esac)
  test "$(git hash-object "$file")" = "$expected" || { echo "File changed after release; stopping."; exit 1; }
done
git diff --stat "$base" HEAD -- app.js index.html
case "${1:-}" in
 --apply) git restore --source="$base" --worktree -- app.js index.html
 echo "Restored locally. Review the diff and run tests before committing.";;
 "") echo "Dry run. Use --apply for local restoration.";;
 *) exit 2;;
esac
