/*
 * runner.ts - the adapter of the Runner port: runs the checks of the host
 * project in its root, `node --test .claude/checks/run.test.mts`, verifies each
 * with its rule file, and copies, compares and restores the files of both
 * (scripts/lib/checks.ts).
 */

import { changedChecks, mismatches, restoreChecks, runChecks, saveChecks } from "../../../../../scripts/lib/checks.ts";
import type { Runner } from "../ports.ts";

export const checksRunner: Runner = { run: runChecks, mismatches, save: saveChecks, changed: changedChecks, restore: restoreChecks };
