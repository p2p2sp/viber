/*
 * build-rules.ts - which files under .claude/rules/ are project rules of the
 * plugin.
 */

import { VIBER_DIR } from "../../../../scripts/lib/rule-globs.ts";

/** True for a project rule of the plugin: a path under VIBER_DIR, a `check-<id>.md` an earlier version wrote beside a check too. */
export const isStepRule = (path: string): boolean => path.startsWith(VIBER_DIR);
