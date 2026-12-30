#!/bin/bash
# Installs the uncleared prose check on this machine. Run it from anywhere in the site's repo, and again
# after prose-check.sh changes.
#
# The check is copied into the repo's shared hooks folder, so it covers every worktree, including ones on
# branches without these files. To undo: delete pre-commit and pre-merge-commit from that folder.
set -eu
MARK='joecwallace.com prose check'
source="$(cd "$(dirname "$0")" && pwd)/prose-check.sh"
common=$(git rev-parse --path-format=absolute --git-common-dir)
hooks="$common/hooks"

stop() { echo "Not installed: $1" >&2; exit 1; }

if elsewhere=$(git config --get core.hooksPath); then
  stop "core.hooksPath is set to $elsewhere, so Git wouldn't run a hook from $hooks."
fi
# Look at both before writing either.
for hook in pre-commit pre-merge-commit; do
  if [ -e "$hooks/$hook" ] || [ -L "$hooks/$hook" ]; then
    grep -q "$MARK" "$hooks/$hook" || stop "$hooks/$hook is already there, and isn't this check."
  fi
done

mkdir -p "$hooks"
for hook in pre-commit pre-merge-commit; do
  # Moved into place whole, as commits may be running.
  cp "$source" "$hooks/$hook.new"
  chmod +x "$hooks/$hook.new"
  mv "$hooks/$hook.new" "$hooks/$hook"
  echo "Installed $hooks/$hook"
done
