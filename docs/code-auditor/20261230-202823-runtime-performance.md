# Code audit: viber/

## runtime-performance (11)

### 6 - viber/skills/commit/scripts/lib/commit.ts:44 - commit.sh starts about four git processes per named path
Hunt: io-per-item
Defect: `stagePaths` stages and probes every named path with its own synchronous git calls, although the adapters already take path lists in chunks.
Proof:
- N = the paths named to the commit skill. Nothing bounds it: `for (const token of text.split(/[ \t\n,]+/)) { ... if (path !== null) paths.push(path);` (viber/skills/commit/scripts/lib/commit-args.ts:103-105). The Simple flow hands over every path of a stage: `lines: [paths.join(" ")]` (viber/skills/simple-implementor/scripts/lib/simple-run.ts:694).
- Loop: `for (const path of paths) {` (commit.ts:44), `if (git.indexHolds(root, path)) {` (:46), `const exit = write.stageTracked(root, path);` (:47), `const added = git.untrackedFiles(root, path);` (:51), `const exit = added.length > 0 ? write.stage(root, added) : 0;` (:52), `if (git.indexHolds(root, path) || git.headHolds(root, path)) known.push(path);` (:55).
- Each is one process: `return execFileSync("git", args, ...)` (viber/skills/commit/scripts/lib/adapters/git.ts:13), `return statusOf(spawnSync("git", args, ...))` (viber/skills/commit/scripts/lib/adapters/git-write.ts:20).
- Growth: a changed tracked file costs 4 processes (indexHolds, add -u, ls-files --others, indexHolds), a new file 4 (indexHolds, ls-files --others, add, indexHolds), so 4N against a constant number per chunk.
- Frequency: once per commit by named paths. Callers: `const known = stagePaths(root, paths, ports);` (commit.ts:77), its only caller, reached from `const result = runCommit(process.argv.slice(2), ...)` (viber/skills/commit/scripts/commit.ts:80), run by every `/viber:commit <paths>` and every commit step of the Simple flow.
Fix: Split the paths into tracked, untracked and HEAD-only with one `ls-files` / `ls-files --others` / `ls-tree` call per `pathChunks` chunk, as `stageable` in full-implementor's adapters/git.ts does, then stage each group in one call.

### 5 - viber/skills/full-planner/scripts/lib/plan-check.ts:223 - the glob is compiled again for every file of the tree
Hunt: repeated-setup
Defect: `entryFiles` calls `globRegex(path)` inside the filter callback, so each glob of the code map is translated and compiled once per repository file.
Proof:
- N = files of the repository, unbounded: `const listed = git(root, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]); if (listed !== null) return listed.split("\0")...` (viber/skills/full-planner/scripts/lib/adapters/tree.ts:25-26).
- Loop: `return /[*?]/.test(path) ? tree.filter((file) => globRegex(path).test(file)) : [path];` (plan-check.ts:223). `globRegex` walks the glob with a `glob.slice(i)` per character (viber/skills/full-planner/scripts/lib/plan-order.ts:46-47) and ends in `return new RegExp(`^${out}$`);` (plan-order.ts:58).
- Growth: G globs x N files compilations where G suffice; `maps` and `split` do it twice: `new Set(entries.flatMap((line) => entryFiles(line, tree)))` and `const top = heaviest(code, tree);` (viber/skills/full-planner/scripts/lib/plan-run.ts:185-186).
- Callers of `entryFiles`: plan-run.ts:185 and `const files = entryFiles(line, tree);` (viber/skills/full-planner/scripts/lib/plan-split.ts:33, `sizesOf`, used by `heaviest` and `sizeLines`). They run on `ctx.call("maps", ...)` (plan-drive.ts:265), `ctx.call("sizes", ...)` (:374) and `ctx.call("split", ...)` (:390): one to several times per planning run.
- The other users compile outside the loop: `const pattern = globRegex(entry.path); for (const file of tree) if (pattern.test(file))` (plan-order.ts:67-68).
Fix: Compile once before the filter: `const pattern = globRegex(path); return tree.filter((file) => pattern.test(file));`.

### 5 - viber/skills/memory/scripts/lib/memory-run.ts:139 - grouping the tracked files copies the group for every file
Hunt: complexity-cliff
Defect: `carve` rebuilds the whole array of a subdirectory for each file added to it, quadratic in the files of that subdirectory, and repeats this on every round and every nested level.
Proof:
- N = tracked text files, unbounded: `const listed = git(root, ["ls-files", "-z", "--eol"]);` ... `return listed.out.split("\0").flatMap(...)` (memory-run.ts:108-110).
- Loop: `while (overWork(own)) {` (:132), `for (const f of own) {` (:134), `groups.set(child, [...(groups.get(child) ?? []), f]);` (:139), then `carve(heaviest[0]);` (:145).
- Growth: a child of k files copies 0 + 1 + ... + (k-1) = k(k-1)/2 elements. A repository whose 20000 files lie under `src/` copies about 2 x 10^8 elements in the first round; the recursion into `src/` and each further `while` round group the remaining files again.
- The loop is entered exactly by large trees: `files.length > SPLIT_FILES` with `const SPLIT_FILES = 250;` (:120, :21); that limit starts the work, it does not cap N.
- Frequency: once per `/viber:memory` run. Only caller: `const targets = split(dirs, workload(root));` (:175) in `prepare`, called from `if (command === "prepare") out = prepare(root, cwd, rest);` (:389).
Fix: Push into the existing array (`const list = groups.get(child); if (list) list.push(f); else groups.set(child, [f]);`).

### 5 - viber/scripts/pr-reply.sh:180 - --all downloads the whole comment list again for every reply
Hunt: io-per-item
Defect: `--all` calls `reply_one` per ready item, and each call pages through all comments of the pull request just to look for one marker.
Proof:
- N = ready items of review.md (pr-threads.sh lists at most 100 threads, 100 comments and 100 reviews), times C = comments of the pull request, which nothing bounds: `--paginate` with no `per_page`.
- Loop: `printf '%s\n' "$items" | while IFS=$tab read -r line file; do` (pr-reply.sh:318), `out=$(reply_one "$key" "$file" 2>&1 </dev/null)` (:327).
- Per item: `comments=$(ghapi --paginate --jq ... "repos/$slug/pulls/$n/comments" 2>&1)` (:180-181) or `comments=$(ghapi --paginate --jq '.[] | .body | split("\n") | .[0]' "repos/$slug/issues/$n/comments" 2>&1)` (:191-192).
- Growth: N x pages(C) requests, in series, where pages(C) for each of the two lists would do; at the API's default page of 30 a pull request with 150 comments and 20 ready threads makes 100 list requests instead of 5.
- The repeat is not needed against a double post: each key is posted once per run, `case $seen in *"...$key..."*) continue ;; esac` (:322-324).
- Frequency: once per `/viber:pr-feedback-reply` run, on the command `--list` prints: `printf 'RUN="%s/scripts/pr-reply.sh" --all "%s"\n'` (:306). `reply_one` has one other caller, the single-reply form (:241), which reads the list once.
Fix: In `--all` read each of the two lists once, with `per_page=100`, before the loop and let `reply_one` search the text it is handed.

### 4 - viber/hooks/scripts/lib/check-gate.ts:207 - the HEAD text is read by a new git process per check and file
Hunt: io-per-item
Defect: The gate caches the work-tree text of a file across checks but starts `git show` again for every check the same file violates.
Proof:
- N = pairs of a violated check and an own file. The checks are the host's, unbounded: `fs.readdirSync(`${root}/${DEFS_DIR}`)` (viber/scripts/lib/checks.ts:82); the files are all of the coder's: `const paths = io.checkedFiles(root).filter(isOwn);` (check-gate.ts:194).
- Loop: `for (const check of await soundChecks(...)) {` (:198), `for (const path of paths.filter((each) => matches(check, each))) {` (:201), `if (!texts.has(path)) texts.set(path, io.text(...));` (:202, cached), `const old = io.headText(root, path);` (:207, not cached).
- One process each: `const done = spawnSync("git", ["show", `HEAD:${path}`], ...)` (checks.ts:76).
- Growth: one synchronous process per violating pair, C x F at worst, where F reads suffice.
- Frequency: every ending of a coder with DONE: `"matcher": "^(viber:)?(task-coder|simple-coder)$"` under SubagentStop (viber/hooks/hooks.json:42). Only caller of `violatedChecks`: check-gate.ts:239.
- The work shares a fixed limit, `const LIMIT_MS = 30_000;` (viber/hooks/scripts/check-gate.ts:79), after which the coder is let go unchecked.
Fix: Keep the HEAD texts in a map beside `texts`, so each file is read from HEAD at most once.

### 4 - viber/hooks/scripts/write-record.sh:20 - every file write of every session starts node, mostly to do nothing
Hunt: repeated-setup
Defect: The PostToolUse wrapper starts a Node process that loads and strips several TypeScript modules on each Edit, Write and NotebookEdit, although outside a build and outside a coder it only finds that there is nothing to record.
Proof:
- N = Edit, Write and NotebookEdit calls of a session, unbounded; the matcher is on the tool alone: `"matcher": "Edit|Write|NotebookEdit"` with `"command": "bash \"${CLAUDE_PLUGIN_ROOT}/hooks/scripts/write-record.sh\""` (viber/hooks/hooks.json:18-22).
- `if ! command -v node >/dev/null 2>&1; then ... exit 0` is the only early exit (write-record.sh:15-19), then `node "${0%[/\\]*}/write-record.ts" 2>/dev/null || true` (:20).
- What it decides with no open record and no coder: `session: session !== null && io.exists(session) ? session : null` (viber/hooks/scripts/lib/write-record.ts:57), `if (session === null && agentFile === null) return false;` (:105). That is an existence test bash can make.
- Modules loaded for it: `import { RUNNER } from "../../../scripts/lib/checks.ts";` (write-record.ts:9), which for one constant also loads `node:child_process` and rule-globs.ts (viber/scripts/lib/checks.ts:12-17).
- Growth: one node process per write call, and the hook is synchronous, so each tool call waits for it. Callers: the PostToolUse entry above and the SubagentStart entry (hooks.json:34).
Fix: In write-record.sh read the payload and exit before starting node when it names no coder agent and no record lies under `.temp/viber/records/` of the repository; else pipe the payload to node.

### 3 - viber/scripts/pr-facts.sh:346 - one gh call in series per issue of the pull request
Hunt: io-per-item
Defect: With two or more issues every title is fetched by its own `gh issue view`, and an issue named as an argument costs a second call for its state.
Proof:
- N = issue numbers in the `Resolves` footers of all commits ahead of the target plus those of the arguments, with no cap: `issues=$(git log --format=%B "$tref..HEAD" 2>/dev/null | grep -E '^Resolves...' | grep -o -E '#[0-9]+' | tr -d '#' | sort -n -u)` (pr-facts.sh:262), `for n in $footers; do add_issue "$n"; done` (:333).
- Loop: `for n in $issues; do` (:346), `t=$(gh issue view "$n" --json title --jq '.title' ...)` (:347). For arguments: `while IFS= read -r ref; do` (:300), `read_state "$n"` (:323), `state_out=$(gh issue view "$1" --json state --jq '.state' 2>&1)` (:277).
- Growth: N processes and requests, up to 2N for argument issues, in series; one GraphQL request with an alias per issue returns title and state of all.
- Frequency: once or twice per `/viber:pr-create`, as its preload `"${CLAUDE_PLUGIN_ROOT}/scripts/pr-facts.sh"` (viber/skills/pr-create/SKILL.md:15) and its rerun with references (:22). N is small for a feature branch, larger for a release branch.
Fix: Read title and state together, in one aliased `gh api graphql` call for all numbers.

### 3 - viber/skills/verification/templates/run.test.mts:229 - the nightly job pages through every open issue to find its own
Hunt: query-shape
Defect: `openIssue` loads all open issues and pull requests with their bodies and filters them in code for the marker.
Proof:
- N = open issues and pull requests of the host repository, unbounded: `for (let page = 1; ; page++) {` (run.test.mts:229), ``const issues = (await github("GET", `/issues?state=open&per_page=100&page=${page}`)) as Issue[];`` (:230).
- Filter in code: `const found = issues.find((issue) => issue.pull_request === undefined && trusted(issue) && idsIn(issue.body) !== undefined);` (:231), `if (found !== undefined || issues.length < 100) return found;` (:232).
- Growth: floor(N/100) + 1 requests in series, each with up to 100 whole bodies. The common green night, with no such issue, always reads every page.
- Frequency: once per nightly run, `- cron: "17 {{HOURS}} * * *"` (viber/skills/verification/templates/viber-verification.yml:6). Only caller: `const issue = await openIssue();` (:270) in `report()`, called by the test "issue report" (:305).
Fix: Open the issue with a fixed label and list with `labels=<label>`, so the answer holds only the runner's own issues.

### 3 - viber/skills/memory/scripts/lib/memory-run.ts:80 - each memory file scans the whole file list for the orphan test
Hunt: complexity-cliff
Defect: `orphans` runs a linear search over all tracked files for every CLAUDE*.md node or section.
Proof:
- M = memory files below the root, F = tracked files, both unbounded: `const tracked = listed.out.split("\0").filter((path) => path !== "");` (memory-run.ts:72), `const candidates = [...new Set([...tracked, ...status])].filter((path) => nodeBelow(path, [""]) && ...)` (:75).
- Loop: `for (const path of candidates) {` (:77), `if (tracked.some((other) => inside(other, dir) && !CLAUDE_FILE.test(...))) continue;` (:80).
- Growth: M x F string comparisons, the search ending only at the first file of the directory; F grows with the repository and M with its directories.
- Frequency: once per `/viber:memory` run. Only caller: `orphans(root, status).map(...)` (:169) in `prepare` (:389). Each step is a prefix test, so the cost shows only in very large trees.
Fix: Build once the set of all ancestor directories of the tracked files that are no CLAUDE*.md and test `dir` against it.

### 2 - viber/skills/full-implementor/scripts/lib/build-tasks.ts:291 - globs of every open task are resolved on the tree per reported path
Hunt: complexity-cliff
Defect: `treeCheck` calls `ownedFiles(each, ctx.files())` for each reported path and each unfinished task, recompiling the task's globs and testing them on every repository file each time.
Proof:
- P = paths of the coder's `FILES:` outside its `Files`, unbounded: `for (const path of files.paths) {` (build-tasks.ts:283), skipped only by `if (literal.has(path) || run.extra.includes(path)) continue;` (:284) and `if (own.has(path))` (:286). F = repository files: `files: () => (listed ??= tree.files(root)),` (viber/skills/full-implementor/scripts/lib/build-run.ts:259).
- Loop: `const owner = ctx.tasks.find((each) => each.num !== task.num && runOf(ctx, each.num).state !== "done" && ... (ownedFiles(each, ctx.files()).has(path) || ...` (:291). `ownedFiles` runs `const pattern = globRegex(entry.path); for (const file of tree) if (pattern.test(file)) owned.add(file);` (viber/skills/full-planner/scripts/lib/plan-order.ts:67-68).
- Growth: P x (globs of the unfinished tasks) x F regex tests, where globs x F suffice.
- Frequency: once per coder return with DONE, `const { wrong, asks } = treeCheck(ctx, task, files);` (:505), its only caller. It needs unplanned paths and later tasks with globs, so N is small in practice.
Fix: Compute the owned set of each unfinished task once before the loop, or test the single path against the task's literal paths and glob patterns.

### 2 - viber/skills/full-implementor/scripts/lib/build-tasks.ts:302 - six git processes and an index copy per shared file
Hunt: io-per-item
Defect: `treeCheck` asks for the diff of each shared file alone, and each `diff` call sets up its own temporary index.
Proof:
- N = files the task and another one mark `~`, with no cap in the code: `for (const path of sharedPaths(ctx, task)) {` (build-tasks.ts:299), `lostLines(ctx.git.diff(ctx.root, [path]))` (:302).
- Per call: `ls-files`, `ls-files --others` and `ls-tree` in `stageable` (viber/skills/full-implementor/scripts/lib/adapters/git.ts:37-38), `git(root, ["rev-parse", "--absolute-git-dir"])` (:62), `fs.copyFileSync(`${dir}/index`, index)` (:68), `git(root, ["add", "-A", "--", ...add], env)` (:71), `git(root, ["diff", ...])` (:73).
- Growth: 6N processes and N copies of the index, whose size grows with the repository; `diff` already takes a list of paths.
- Frequency: once per coder return with DONE, `treeCheck(ctx, task, files)` (:505). N is a handful of registration files in a usual plan.
Fix: Ask for one diff of all shared paths and split it at its `diff --git` lines before `lostLines`.
