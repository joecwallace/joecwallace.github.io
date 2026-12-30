#!/bin/bash
# joecwallace.com prose check
#
# Blocks a commit when a file under content/prose/ doesn't match what Joe Cleared, as the private stash
# records it. It looks at what is about to be committed, not at the files on disk, and it never prints
# what's in either. Installed by install-prose-check.sh as a copy, so it needs nothing from the working
# tree.
#
#   content/prose/introduction.md       pieces/introduction/cleared.md
#   content/prose/introduction/<file>   pieces/introduction/media/<file>
#   content/prose/posts/<name>.md       pieces/<name>/cleared.md
#   content/prose/posts/<name>/<file>   pieces/<name>/media/<file>
set -u -o pipefail

common=$(git rev-parse --path-format=absolute --git-common-dir) || exit 1
stash="$(dirname "$common")/.private"

# Whether the clearance record lists a reader who is still waiting.
waiting() {
  awk '
    /^## / { readers = tolower($0) ~ /^## readers[[:space:]]*$/; next }
    readers && tolower($0) ~ /(^|[^a-z])waiting([^a-z]|$)/ { found = 1 }
    END { exit !found }
  ' "$1"
}

# The checksum in the last row of the record's Media table that names media/<file>.
recorded() {
  FILE="media/$2" awk -F'[|`]' '
    /^## / { media = tolower($0) ~ /^## media[[:space:]]*$/ }
    media {
      named = 0; sum = ""
      for (i = 1; i <= NF; i++) {
        field = $i; gsub(/^[[:space:]]+|[[:space:]]+$/, "", field)
        if (field == ENVIRON["FILE"]) named = 1
        if (length(field) == 64 && field !~ /[^0-9a-f]/) sum = field
      }
      if (named && sum != "") found = sum
    }
    END { print found }
  ' "$1"
}

# Prints what's wrong with a staged prose file, if anything.
problem() {
  local file=$1 piece media= record sum
  case $file in
    content/prose/introduction.md) piece=introduction ;;
    content/prose/introduction/*) piece=introduction media=${file#content/prose/introduction/} ;;
    content/prose/posts/*/*)
      piece=${file#content/prose/posts/}
      media=${piece#*/} piece=${piece%%/*}
      ;;
    content/prose/posts/*.md) piece=${file#content/prose/posts/} piece=${piece%.md} ;;
    *) echo "no Piece matches this file"; return ;;
  esac
  record="$stash/pieces/$piece"

  if [ ! -d "$stash/pieces" ]; then
    echo "the private stash, .private/ in the main checkout, wasn't found"
  elif [ ! -f "$record/clearance.md" ]; then
    echo "its Piece has no clearance record in the private stash"
  elif waiting "$record/clearance.md"; then
    echo "someone is still waiting to read it"
  elif [ ! -f "$record/cleared.md" ]; then
    echo "its Piece has no Cleared copy"
  elif [ -z "$media" ]; then
    git cat-file blob ":$file" | cmp -s - "$record/cleared.md" ||
      echo "doesn't match the Cleared copy"
  else
    sum=$(git cat-file blob ":$file" | shasum -a 256)
    [ "${sum%% *}" = "$(recorded "$record/clearance.md" "$media")" ] ||
      echo "doesn't match its recorded checksum"
  fi
}

# Every prose file this commit adds or changes. Removing one publishes nothing.
check() {
  local file why status=0
  while IFS= read -r -d '' file; do
    case $file in
      content/prose | content/prose/*) ;;
      *) continue ;;
    esac
    why=$(problem "$file")
    if [ -n "$why" ]; then
      echo "prose check: $file: $why" >&2
      status=1
    fi
  done
  return $status
}

git diff --cached --name-only -z --no-renames --no-relative --ignore-submodules=none --diff-filter=d | check
