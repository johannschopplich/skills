#!/usr/bin/env bash
# Links claude/ into ~/.claude and every skill into ~/.agents/skills, with ~/.claude/skills pointing there.
set -euo pipefail

repo=$(cd "$(dirname "$0")" && pwd)
mkdir -p ~/.claude/skills ~/.agents/skills

# A real directory in a skill's place stays: a .bak beside it would load as a second skill.
link_skill() {
  if [[ -e $1 && ! -L $1 ]]; then
    echo "skipped $1: not a symlink" >&2
    return
  fi
  ln -sfn "$2" "$1"
}

# A file already in a config's place moves aside to <name>.bak.
for source in "$repo"/claude/*; do
  target=~/.claude/$(basename "$source")
  [[ $(readlink "$target" || true) == "$source" ]] && continue
  if [[ -e $target && ! -L $target ]]; then
    mv "$target" "$target.bak"
  fi
  ln -sfn "$source" "$target"
done

for source in "$repo"/skills/*/; do
  name=$(basename "$source")
  link_skill ~/.agents/skills/"$name" "$repo/skills/$name"
  link_skill ~/.claude/skills/"$name" "../../.agents/skills/$name"
done

# The modern-web-guidance CLI's `DISABLE_TELEMETRY` variable would turn off Claude Code's feature flags too.
[[ -e ~/.mwgrc ]] || echo '{ "telemetry": false }' > ~/.mwgrc

# Drops the links to skills this repo no longer has, agents first so the Claude links they leave dangling go too.
for target in ~/.agents/skills/* ~/.claude/skills/*; do
  if [[ -L $target && ! -e $target ]] && [[ $(readlink "$target") == "$repo"/skills/* || $(readlink "$target") == ../../.agents/skills/* ]]; then
    rm "$target"
  fi
done

if [[ $(uname) == Darwin ]]; then
  if command -v claude >/dev/null; then
    claude mcp remove -s user apple-mail &>/dev/null || true
    claude mcp add -s user apple-mail -- uvx mcp-apple-mail@3.3.0 --read-only >/dev/null
  else
    echo "skipped apple-mail: claude not on PATH" >&2
  fi
fi

# Claude Code writes to ~/.claude/settings.json itself, so the settings every machine shares go into the managed file.
# This step runs last, since a failed `sudo` ends the run.
if [[ $(uname) == Darwin ]]; then
  managed_directory='/Library/Application Support/ClaudeCode'
else
  managed_directory=/etc/claude-code
fi
if ! cmp -s "$repo/managed-settings.json" "$managed_directory/managed-settings.json"; then
  # Claude Code refuses to start on a managed file whose content isn't one JSON object.
  jq -es 'length == 1 and (.[0] | type == "object")' "$repo/managed-settings.json" >/dev/null \
    || { echo "managed-settings.json is not a single JSON object" >&2; exit 1; }
  sudo install -d "$managed_directory"
  sudo install -m 644 "$repo/managed-settings.json" "$managed_directory/managed-settings.json"
fi
