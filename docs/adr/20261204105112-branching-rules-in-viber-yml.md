# A repository's branching rules are data in viber.yml

Status: accepted (2026-12-04)

Later skills must create a correct branch and open a pull request against the right target without asking, so viber needs each repository's branching rules. They live as a `branching:` > `types:` > `<type>:` group with the keys `base`, `name` and `target` in `.claude/viber.yml`, read by one script reader that uses the file's existing line grammar, because in viber scripts decide and a script can read data but not prose.

Rejected: a prose rule file under `.claude/rules/` - the model would interpret it anew on every use and no script could read it, even though project conventions usually go there.

Consequences: the group lives in each user's repository, not in the plugin, so moving the rules elsewhere later means migrating every repository's file by hand. Setup's reset (the template over the whole file) removes the group, and setup then detects the rules again.
