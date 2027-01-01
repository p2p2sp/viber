// migrate.ts - brings the host project's .claude/viber.yml of an earlier schema
// to the one of the setup template. A file below schema 8 loses `build.rules`
// with the comment right above it; its value is not carried over to
// `build.memory`, which is on while missing. The entry holds no logic:
// lib/migrate-config.ts does all of it; the wrapper migrate.sh runs it.
//
// Contract:
//   argv   : none, or `check`: writes nothing.
//   cwd    : any directory inside the host project; the repository root is
//            resolved here, the cwd itself outside a repository. env: none.
//   reads  : <root>/.claude/viber.yml, ../templates/viber.yml (its schema).
//   writes : <root>/.claude/viber.yml, first copied to
//            <root>/.temp/viber/setup/viber.yml.bak.
//   stdout : with `check` the line `viber.yml: migrate` when there is something
//            to migrate, else nothing. Without it one line:
//              viber.yml: migrated to schema <n> (previous file saved to .temp/viber/setup/viber.yml.bak)
//              viber.yml: nothing to migrate (left untouched)
//              viber.yml: backup failed - left untouched
//              viber.yml: write failed (cannot write <path>)
//   exit   : 0; 2 when the backup or the write failed.

import { resolve } from "node:path";
import { nodeFs } from "./lib/adapters/fs.ts";
import { gitCommand } from "./lib/adapters/git.ts";
import { migrateConfig } from "./lib/migrate-config.ts";

const cwd = process.cwd().replaceAll("\\", "/");
const { line, failed } = migrateConfig(nodeFs, gitCommand.repoRoot(cwd) ?? cwd, resolve(import.meta.dirname, "../templates/viber.yml"), process.argv[2] !== "check");
if (line !== null) process.stdout.write(`${line}\n`);
process.exitCode = failed ? 2 : 0;
