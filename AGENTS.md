After a push, update the dev box: `ssh dev 'git -C ~/skills pull --ff-only && ~/skills/install.sh'`. A change to `skills.txt`, to a repo it lists, or to `skills/servers/dev/provision.sh` needs a provision run instead.

The hooks' tests run with `node --test claude/hooks/`.
