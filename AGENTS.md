# Skills

My agent skills, global `CLAUDE.md`, rules, and hooks; this checkout is linked live into `~/.claude` and `~/.agents/skills`.

## Commands

```sh
node --test claude/hooks/
```

## Conventions

- Edit in a worktree off `main`, since an edit here takes effect in every session before it's reviewed. The branch lands by fast-forwarding `main` here.
- `managed-settings.json` is copied, not linked: a change reaches the Mac once `install.sh` runs from the `main` checkout, which asks for the `sudo` password. A worktree's `install.sh` relinks `~/.claude` and `~/.agents/skills` to that worktree.
- After a push, update the dev box: `ssh dev 'git -C ~/skills pull --ff-only && ~/skills/install.sh'`. A change to `skills.txt`, to a repo it lists, to `managed-settings.json`, or to `skills/servers/dev/provision.sh` needs a provision run instead.
