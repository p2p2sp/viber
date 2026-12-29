/*
 * runner.ts - the adapter of the Runner port: runs the checks of the host
 * project in its root, `node --test .claude/checks/run.test.mts`, and copies,
 * compares and restores their directory (scripts/lib/checks.ts).
 */

import { changedChecks, restoreChecks, runChecks, saveChecks } from "../../../../../scripts/lib/checks.ts";
import type { Runner } from "../ports.ts";

export const checksRunner: Runner = { run: runChecks, save: saveChecks, changed: changedChecks, restore: restoreChecks };
