---
paths:
  - "viber/skills/setup/templates/viber.yml"
  - "viber/skills/full-implementor/scripts/lib/build-config.ts"
  - "viber/scripts/lib/branching-rules.ts"
  - "viber/skills/intent/scripts/spec-paths.sh"
  - "viber/skills/setup/scripts/lib/branching-detect.ts"
  - "viber/skills/setup/scripts/lib/migrate-config.ts"
  - "viber/skills/extension/scripts/extension.ts"
  - "viber/skills/verification/scripts/verification.ts"
  - "viber/skills/full-planner/scripts/lib/plan-run.ts"
  - "viber/hooks/scripts/session-start.sh"
---

- Read `.claude/viber.yml` in `.ts` only through `linesOf` (`build-config.ts`): a second line grammar reads the same file otherwise.
- A missing file, group or key and an invalid value give the documented default, never an error.
- `build.specifications` is parsed twice, by `specificationsOf` and by the awk of `spec-paths.sh`: change both, or the flows write to different directories.
- Change a user's file by inserting text, every other byte kept, never by parsing and writing it back: it holds the user's comments, and setup compares it with the template byte for byte.
- With a new, renamed or moved key raise `schema:` in the template and move the old key in `migrated` (`migrate-config.ts`), the only code that knows it: `session-start.sh` sends users to setup by that number alone.
