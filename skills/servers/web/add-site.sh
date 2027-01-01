#!/usr/bin/env bash
# Adds a site to the web box from the Mac: deploy key, checkout, HTTP vhost, and the GitHub Actions secrets.
set -euo pipefail

domain=${1:?usage: add-site.sh <domain> <owner/repo> [web-root] [user]}
repo=${2:?usage: add-site.sh <domain> <owner/repo> [web-root] [user]}
web_root=${3:-}
user=${4:-}
host=$(ssh -G web | awk '$1 == "hostname" { print $2 }')

deploy_pub=$(ssh web site key "$domain" "$user")
existing_keys=$(gh repo deploy-key list -R "$repo" --json key -q '.[].key')
if ! grep -qxF "$(awk '{ print $1, $2 }' <<< "$deploy_pub")" <<< "$existing_keys"; then
  gh repo deploy-key add /dev/stdin -R "$repo" -t web <<< "$deploy_pub"
fi

# `site add` owns the defaults and keeps the stored root and user on a rerun; ssh drops an empty argument, hence the quotes.
ssh web "site add '$domain' '$repo' '$web_root' '$user'"

ssh web site action-key "$domain" | gh secret set DEPLOY_SSH_KEY -R "$repo"
deploy_user=$(ssh web site user "$domain")
gh variable set DEPLOY_USER -R "$repo" --body "$deploy_user"
gh variable set DEPLOY_HOST -R "$repo" --body "$host"
gh variable set DEPLOY_KNOWN_HOSTS -R "$repo" --body "$host $(ssh web cat /etc/ssh/ssh_host_ed25519_key.pub | awk '{ print $1, $2 }')"

echo "added $domain"
