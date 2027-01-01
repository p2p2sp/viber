// migrate.ts - brings the host project's .claude/viber.yml of an earlier schema
// to the one of the setup template. A file below schema 8 loses `build.rules`
// with the comment right above it; its value is not carried over to
// `build.memory`, which is on while missing. It also removes the file of the
// findings registry, .claude/checks/findings.md, once a copy of it stands. The
// entry holds no logic: lib/migrate-config.ts does all of it; the wrapper
// migrate.sh runs it.
//
// Contract:
//   argv   : none, or `check`: writes nothing.
//   cwd    : any directory inside the host project; the repository root is
//            resolved here, the cwd itself outside a repository. env: none.
//   reads  : <root>/.claude/viber.yml, ../templates/viber.yml (its schema),
//            <root>/.claude/checks/findings.md.
//   writes : <root>/.claude/viber.yml, first copied to
//            <root>/.temp/viber/setup/viber.yml.bak;
//            <root>/.claude/checks/findings.md deleted, first copied to
//            <root>/.temp/viber/setup/findings.md.bak.
//   stdout : with `check` the line `viber.yml: migrate` when the configuration
//            is left to migrate and `findings.md: migrate` when the registry
//            file is, else nothing. Without it one line for each of the two
//            that had something to migrate, the `nothing` line with none:
//              viber.yml: migrated to schema <n> (previous file saved to .temp/viber/setup/viber.yml.bak)
//              viber.yml: nothing to migrate (left untouched)
//              viber.yml: backup failed - left untouched
//              viber.yml: write failed (cannot write <path>)
//              findings.md: removed (previous file saved to .temp/viber/setup/findings.md.bak)
//              findings.md: backup failed - left untouched
//              findings.md: remove failed (cannot remove <path>)
//   exit   : 0; 2 when a backup, the write or the removal failed.

import { resolve } from "node:path";
import { nodeFs } from "./lib/adapters/fs.ts";
import { gitCommand } from "./lib/adapters/git.ts";
import { migrateConfig } from "./lib/migrate-config.ts";

const cwd = process.cwd().replaceAll("\\", "/");
const { lines, failed } = migrateConfig(nodeFs, gitCommand.repoRoot(cwd) ?? cwd, resolve(import.meta.dirname, "../templates/viber.yml"), process.argv[2] !== "check");
for (const line of lines) process.stdout.write(`${line}\n`);
process.exitCode = failed ? 2 : 0;
