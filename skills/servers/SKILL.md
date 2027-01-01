---
name: servers
description: "The user's Hetzner servers – web (Kirby sites) and dev (remote Claude Code and T3 Code): provisioning, patching, debugging, and adding or deploying a site."
disable-model-invocation: true
---

# Servers

Two Hetzner Cloud boxes, Ubuntu 26.04, reached through the SSH aliases in the Mac's `~/.ssh/config`. Host data – IPs, the site list – lives there and on the boxes, never in this skill.

| Alias | Box | Login |
|---|---|---|
| `web` | the sites | `root`; each site runs as `johann` or `demo`, see **User** |
| `dev` | coding agents | `johann` with passwordless sudo; T3 Code over Tailscale only |

Each box is the output of its idempotent `provision.sh`. A change to a box is an edit here plus a rerun; a hand edit on the box is drift the next run overwrites. `PHP_VERSIONS` and `NODE_VERSION` are set in both `provision.sh`: a new version goes into both. Drop a PHP version only once `ssh web site list` shows no site on it, then purge its `php8.x-*` on both boxes, and on web `systemctl disable --now php8.x-fpm-demo` and delete its unit file. Locked out: the Hetzner Console's rescue system.

## Web

**Provision or apply a change:** `rsync -a --delete <skill>/web/ web:/root/servers/ && ssh web bash /root/servers/provision.sh` – it re-renders every vhost from `web/nginx/site-*.conf`.

- **Site** – `/home/<user>/<domain>`, a checkout of `main`. `ssh web site` prints its commands.
- **User** – a site whose login or API token is public, a demo or a plugin playground, runs as `demo`, every other site as `johann`. Each user has its own home, keys, and PHP-FPM service, so a hole in a demo can't read `johann`'s sites.
- **Box-only data** – every path `git status --ignored`, run as the site's user, lists that neither `web/build` nor Kirby recreates, and `.env`, which `web/build` only creates from its template; Kirby recreates `public/media/` and `storage/`'s `cache/`, `sessions/` and `logs/`. Hetzner Backups, 7 daily, are their only copy: no `git clean` in a site. Restore one site: in the Console, create a temporary server from a backup, rsync that site's box-only paths back to web, then delete the temporary server. Rebuilding web from a backup rolls back every site. Deleting web deletes its backups – convert the one to keep into a snapshot first.
- **PHP** – every version in `PHP_VERSIONS` (`web/provision.sh`) runs its own PHP-FPM; a new site gets the newest, `site php` switches one.
- **Logs** – nginx writes no access log. PHP and nginx errors: `/var/log/nginx/<domain>.error.log`; PHP-FPM pool warnings: `/var/log/php<version>-fpm.log`, for `demo` `journalctl -t php<version>-fpm-demo`. The sites' privacy policies promise error logs gone within 30 days, so a change to `web/logrotate/nginx` is a policy change.

### Add a Site

1. `<skill>/web/add-site.sh <domain> <owner/repo> [web-root] [user]` – the plugin playgrounds pass `playground/public demo`, a demo `public demo`. Its deploy keys belong to the gh token: revoking the GitHub CLI's authorization deletes them all.
2. Add `.github/workflows/deploy.yml` from `web/repo/` if the repo lacks it or its copy names `johann@`. Every site builds with `web/build`; a build it doesn't cover is an edit there. The push, or `gh workflow run deploy.yml`, runs the first deploy. Done when that Deploy run is green.
3. Smoke test before DNS: `ssh web site test <domain>`, then `ssh web site test <domain> /panel`. `Status:` absent or 200/30x, no PHP error in the body. A failure that names PHP: `site php <domain> <older version>`, then test again.
4. The user points DNS at `web`: apex and `www` at IONOS, subdomains in Cloudflare, a proxied record set to DNS only – an edge forcing HTTPS sends the challenge to an origin without a certificate. Done when `dig +short <domain>` – and `www.<domain>` for an apex – answers with web's IP.
5. `ssh web site cert <domain>`, then a Cloudflare record goes back to proxied.

### Move a Site to Another User

1. `<skill>/web/add-site.sh <domain> <owner/repo> "" <user>`. The site answers with errors from here until the deploy.
2. As root, copy the box-only data from the old checkout into the new one, owned by the new user.
3. `ssh web deploy <domain>`. A `deploy.yml` in the repo that names `johann@` is replaced with the one in `web/repo/`.
4. On GitHub, delete the site's old deploy key: the `web` key that matches `ssh web site key` for none of the repo's sites. Delete the old checkout once the user agrees.

### Deploy

A push to `main` deploys. By hand, or to read a red run's output: `ssh web deploy <domain>`. A red build restores the previous commit.

### Scheduled Jobs

A site schedules jobs in a repo-root `crontab`: one command and plain arguments per line, run from the site's checkout with its PHP first on PATH and no Node; shell syntax, a `%`, or a variable line rejects the file. Every deploy and provision run applies it; a run that would overlap the job's previous one is skipped. A job still running at 04:30 can die in the patch reboot. Run one by hand: `ssh web "runuser -l <user> -c '/usr/local/lib/servers/site-run <domain> <command>'"`. A job's output: `ssh web journalctl -t site-<domain>`; its failures sit at `-p err`.

### Patch

Unattended, rebooting itself at 04:30 when a package asks. Health check:

```sh
ssh web 'apt list --upgradable; cat /var/run/reboot-required; systemctl --failed --no-legend; journalctl --since -7d -p err | grep -F " site-" | tail -5; certbot certificates 2>/dev/null | grep -E "Certificate Name|Expiry"; grep -h max_children /var/log/php*-fpm.log | tail -3; journalctl --since -7d -u "php*-fpm-demo.service" | grep max_children | tail -3; df -h /'
```

A full disk: `ssh web 'du -sh /home/*/.local/share/pnpm /home/*/.cache'`, then prune per user with `ssh web "runuser -l <user> -c '. ~/.nvm/nvm.sh && pnpm store prune && composer clear-cache'"`.

## Dev

**Provision:** `scp <skill>/dev/provision.sh dev:/tmp/ && ssh dev sudo bash /tmp/provision.sh`. The first run goes in as root – `-o User=root` on both commands, no `sudo` – and closes root login.

After the first run, the user completes each login in their own terminal, inside `ssh dev`:

1. Once the tailnet's access controls hold [`dev/tailnet-policy.hujson`](dev/tailnet-policy.hujson) and its DNS settings have MagicDNS and HTTPS Certificates on: `sudo tailscale up --advertise-tags=tag:dev`, then rerun provision, which hands `tailscale serve` to `johann`.
2. `gh auth login` and `glab auth login` over HTTPS, glab inside `ssh -L 7171:localhost:7171 dev`, then `git config --global user.name '<name>'` and `git config --global user.email '<email>'`
3. `claude`, then `/login`
4. `t3 service install`, then `t3 pair --tailscale` – the pairing link or QR code goes to the phone's T3 app.

- **Lost phone** – remove it in the Tailscale admin console, then on dev `t3 auth session list` and `t3 auth session revoke <id>`.
- **Skills and Claude config** – `SKILLS_REPO` is cloned to `~/skills`, and its `install.sh` links `claude/` and every skill; `skills.txt` lists the third-party skills dev installs. After a push to `SKILLS_REPO` or to a repo `skills.txt` lists, update dev as the `AGENTS.md` of `SKILLS_REPO` says.
- **Claude Code settings** – `install.sh` copies `~/skills/managed-settings.json` to `/etc/claude-code`; managed settings outrank `~/.claude/settings.json`.
- **T3 Code** – permission mode stays off Auto (t3code #15353, #15503). A provision run that moves Node or T3 restarts it, ending its sessions.
- **PHP** – the CLI runs the newest of `PHP_VERSIONS`; `sudo update-alternatives --set php /usr/bin/php<version>` switches it.
- **Docker** – published ports bind to localhost; reach them through `tailscale serve` or an SSH tunnel.
- **Reboots** – manual: `ssh dev 'cat /var/run/reboot-required'`, then `sudo reboot` once no session runs.
