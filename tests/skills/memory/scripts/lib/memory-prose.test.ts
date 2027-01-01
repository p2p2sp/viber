/*
 * memory-prose.ts: the entries of a rule or a CLAUDE.md, whether a sentence may be one, and the text of a file with an
 * entry added, replaced or removed.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pathsOf } from "../../../../../viber/scripts/lib/rule-globs.ts";
import { entriesIn, isProseFile, isRule, LIMIT, ruleFileFor, sentenceFaults, withEdits, withEntry, type Repo } from "../../../../../viber/skills/memory/scripts/lib/memory-prose.ts";

const texts = (text: string): string[] => entriesIn(text).map((entry) => entry.text);
/** `<from>-<to> <text>` of each entry. */
const placed = (text: string): string[] => entriesIn(text).map((entry) => `${entry.from}-${entry.to} ${entry.text}`);

describe("entriesIn", () => {
  it("reads each bullet as one entry, without its bullet", () => {
    assert.deepEqual(placed("- Never cache a token.\n- Close the pool on exit.\n* Keep the order of the hooks.\n"), ["0-0 Never cache a token.", "1-1 Close the pool on exit.", "2-2 Keep the order of the hooks."]);
  });

  it("reads each item of a numbered list as one entry, without its number", () => {
    assert.deepEqual(placed("1. Never cache a token.\n2. Close the pool on exit,\n   since the driver leaks sockets.\n3) Keep the order of the hooks.\n"), ["0-0 Never cache a token.", "1-2 Close the pool on exit, since the driver leaks sockets.", "3-3 Keep the order of the hooks."]);
    assert.deepEqual(placed("Version 2.0 is the base.\n"), ["0-0 Version 2.0 is the base."]);
  });

  it("joins the lines indented under a bullet to it", () => {
    assert.deepEqual(placed("- Never cache a token:\n  it outlives the login,\n\tand the next user reads it.\n- Another.\n"), ["0-2 Never cache a token: it outlives the login, and the next user reads it.", "3-3 Another."]);
  });

  it("joins the lines of a paragraph and splits on a blank line", () => {
    assert.deepEqual(placed("The pool is closed on exit,\nsince the driver leaks sockets.\n\nAnother paragraph.\n"), ["0-1 The pool is closed on exit, since the driver leaks sockets.", "3-3 Another paragraph."]);
  });

  it("a blank line ends a bullet: an indented line behind it is an entry of its own", () => {
    assert.deepEqual(placed("- One.\n\n  Two.\n"), ["0-0 One.", "2-2 Two."]);
  });

  it("a line at the margin right after a bullet is a paragraph of its own, a bullet after a paragraph an entry of its own", () => {
    assert.deepEqual(placed("- One.\nTwo\nthree.\n- Four.\n"), ["0-0 One.", "1-2 Two three.", "3-3 Four."]);
  });

  it("skips the frontmatter, its `---` lines included", () => {
    assert.deepEqual(placed('---\npaths:\n  - "src/**/*.ts"\n---\n\n- Never cache a token.\n'), ["5-5 Never cache a token."]);
  });

  it("skips the headings, which also end an entry", () => {
    assert.deepEqual(placed("# Title\n\n## Part\n- One\n### Deep\n  Two.\n###### Six\nThree.\n"), ["3-3 One", "5-5 Two.", "7-7 Three."]);
  });

  it("skips the code blocks, their fences included", () => {
    assert.deepEqual(placed("- One.\n```sh\n- not an entry\nnpm test\n```\n~~~\n# no heading\n~~~\nTwo.\n"), ["0-0 One.", "8-8 Two."]);
  });

  it("a code block indented under a bullet belongs to it, behind a blank line too, and the indented text right after it", () => {
    assert.deepEqual(placed("- Start it:\n  ```bash\n  make up\n\n  make log\n  ```\n  Wait for it.\n- Two.\n"), ["0-6 Start it: ```bash make up make log ``` Wait for it.", "7-7 Two."]);
    assert.deepEqual(placed("- Start it:\n\n  ```\n  make up\n  ```\n\nTwo.\n"), ["0-4 Start it: ``` make up ```", "6-6 Two."]);
  });

  it("a code block never closed belongs to no bullet", () => {
    assert.deepEqual(placed("- One.\n  ```\n  make up\n- Two.\n"), ["0-0 One."]);
  });

  it("reads a file of CRLF line ends as one of LF", () => {
    assert.deepEqual(placed("# T\r\n\r\n- One,\r\n  two.\r\n- Three.\r\n"), ["2-3 One, two.", "4-4 Three."]);
  });

  it("holds none in an empty file, a file of headings, or one of frontmatter alone", () => {
    for (const text of ["", "\n\n", "# Title\n\n## Part\n", '---\npaths:\n  - "a"\n---\n']) assert.deepEqual(entriesIn(text), [], JSON.stringify(text));
  });

  it("a `---` that is not the first line opens no frontmatter", () => {
    assert.deepEqual(texts("- One.\n\n---\n\n- Two.\n").filter((text) => text !== "---"), ["One.", "Two."]);
  });
});

describe("sentenceFaults", () => {
  const FILES = ["src/lib/parse-input.ts", "src/api/users/list.ts", "Makefile", "docs/setup.md", ".gitignore"];
  const repo = (words: string[] = []): Repo => ({ files: FILES, hasWord: (word) => words.includes(word) });
  const faults = (sentence: string, words: string[] = []): string[] => sentenceFaults(sentence, repo(words));
  const CLEAN = "Never retry a Stripe webhook by hand, since the second delivery charges the customer twice.";

  it("finds none in a sentence that names only a system, a library or a tool from outside", () => {
    assert.deepEqual(faults(CLEAN), []);
    assert.deepEqual(faults("Run the PostgreSQL migrations through Flyway only: a manual change drifts from its history."), []);
    assert.deepEqual(faults("Pin GitHub Actions by commit, never by tag, because a tag can be moved."), []);
  });

  for (const [what, sentence] of [
    ["two lines", "Never retry a webhook.\nIt charges twice."],
    ["a CRLF in it", "Never retry a webhook.\r\nIt charges twice."],
    ["nothing", ""],
    ["blanks alone", "   "],
  ])
    it(`a sentence of ${what} is not one line`, () => assert.deepEqual(faults(sentence), ["it is not one line"]));

  it("counts the 200 bytes of a sentence in bytes, not in characters", () => {
    assert.deepEqual(faults("ż".repeat(100)), []);
    assert.deepEqual(faults("a".repeat(200)), []);
    const long = faults("ż".repeat(101));
    assert.equal(long.length, 1);
    assert.match(long[0], /202 bytes.*200/);
    assert.match(faults("a".repeat(201))[0], /201 bytes/);
  });

  for (const [what, sentence] of [
    ["a backtick", "Never retry a `webhook` by hand."],
    ["an opening curly brace", "Never retry a {webhook by hand."],
    ["a closing curly brace", "Never retry a webhook} by hand."],
    ["a semicolon", "Never retry a webhook; it charges twice."],
    ["an arrow", "A retry => a second charge."],
    ["a call", "Never call retry() by hand."],
    ["a |", "Never retry a webhook | it charges twice."],
  ])
    it(`${what} is code`, () => {
      const found = faults(sentence);
      assert.equal(found.length, 1, found.join("; "));
      assert.match(found[0], /^code characters/);
    });

  it("a path of a tracked file is named, with its punctuation, a leading ./ or backslashes too", () => {
    for (const word of ["src/lib/parse-input.ts", "src/lib/parse-input.ts.", "./src/lib/parse-input.ts,", "src\\lib\\parse-input.ts", '"src/lib/parse-input.ts"']) {
      const found = faults(`Never edit ${word} by hand.`);
      assert.equal(found.length, 1, `${word}: ${found.join("; ")}`);
      assert.match(found[0], /^it names the path /);
    }
  });

  it("a directory holding tracked files is a path, with or without its last slash", () => {
    for (const word of ["src/lib", "src/lib/", "src/api/users", "src/"]) {
      const found = faults(`Keep ${word} free of network calls.`);
      assert.equal(found.length, 1, `${word}: ${found.join("; ")}`);
      assert.match(found[0], /^it names the path /);
    }
  });

  it("a word with a slash that is no path of the repository is none", () => {
    assert.deepEqual(faults("Treat a missing and/or empty header as an error, since the proxy strips it."), []);
    assert.deepEqual(faults("Keep src/li free of network calls."), []);
  });

  it("the name of a tracked file with an extension is named, in any place of the sentence", () => {
    for (const sentence of ["Never edit parse-input.ts by hand.", "Never edit by hand what stands in list.ts.", "Keep .gitignore short.", "Read setup.md first."]) {
      const found = faults(sentence);
      assert.equal(found.length, 1, `${sentence}: ${found.join("; ")}`);
      assert.match(found[0], /^it names the file /);
    }
  });

  it("a tracked file name with no extension is a word like any other", () => {
    assert.deepEqual(faults("Keep the Makefile targets phony, since a directory of that name hides them."), []);
  });

  it("a snake_case word is named only when it stands in the code", () => {
    const sentence = "Never call parse_input twice, since the second call drops the header.";
    assert.deepEqual(faults(sentence, ["parse_input"]), ["it names parse_input, which stands in the code"]);
    assert.deepEqual(faults(sentence), []);
  });

  it("a camelCase word is named only when it stands in the code", () => {
    const sentence = "Never call parseInput twice, since the second call drops the header.";
    assert.deepEqual(faults(sentence, ["parseInput"]), ["it names parseInput, which stands in the code"]);
    assert.deepEqual(faults(sentence), []);
  });

  it("a constant in capitals with an underscore is an identifier too", () => {
    assert.deepEqual(faults("Never raise MAX_RETRIES above three.", ["MAX_RETRIES"]), ["it names MAX_RETRIES, which stands in the code"]);
  });

  it("a plain word is never looked up in the code", () => {
    const asked: string[] = [];
    sentenceFaults(CLEAN, { files: FILES, hasWord: (word) => (asked.push(word), true) });
    assert.deepEqual(asked, []);
  });

  it("an identifier is asked for once, however often the sentence holds it", () => {
    assert.deepEqual(faults("Never call parseInput after parseInput.", ["parseInput"]), ["it names parseInput, which stands in the code"]);
  });

  it("every fault of a sentence is told", () => {
    const found = faults(`Never edit src/lib/parse-input.ts by hand; call parseInput instead ${"x".repeat(200)}`, ["parseInput"]);
    assert.equal(found.length, 4, found.join("; "));
  });
});

describe("withEntry", () => {
  const S = "Never cache a token, since it outlives the login.";

  it("makes a rule with the globs as its paths and the sentence as its one entry", () => {
    const made = withEntry(null, S, ["src/**/*.ts", "lib/*.{js,mjs}"]);
    assert.deepEqual(pathsOf(made), ["src/**/*.ts", "lib/*.js", "lib/*.mjs"]);
    assert.deepEqual(texts(made), [S]);
    assert.ok(made.startsWith("---\n") && made.endsWith(`- ${S}\n`));
  });

  it("makes a CLAUDE.md of the one bullet", () => assert.equal(withEntry(null, S, null), `- ${S}\n`));

  it("appends to a file, the text before as it is", () => {
    assert.equal(withEntry("# src\n\n- One.\n- Two.\n", S, null), `# src\n\n- One.\n- Two.\n- ${S}\n`);
  });

  it("appends to a text with no last line end, and after trailing blank lines", () => {
    assert.equal(withEntry("- One.", S, null), `- One.\n- ${S}\n`);
    assert.equal(withEntry("- One.\n\n\n", S, null), `- One.\n- ${S}\n`);
  });

  it("keeps the CRLF line ends of the file", () => {
    assert.equal(withEntry("# src\r\n\r\n- One.\r\n", S, null), `# src\r\n\r\n- One.\r\n- ${S}\r\n`);
  });

  it("makes the one entry of an empty file", () => assert.equal(withEntry("", S, null), `- ${S}\n`));

  it("adds exactly one entry, the last, to whatever the file ends on", () => {
    const rule = '---\npaths:\n  - "src/*.ts"\n---\n\n- One.\n';
    for (const text of [rule, "# T\n\nA paragraph\nof two lines.\n", "# T\n", "- One:\n  with more.\n", "- One.\n\n```sh\nnpm test\n```\n", "Text\n\n## Empty part\n"]) {
      const made = withEntry(text, S, ["ignored/**"]);
      assert.deepEqual(texts(made), [...texts(text), S], JSON.stringify(text));
      assert.ok(made.startsWith(text.trimEnd()), JSON.stringify(text));
    }
    assert.deepEqual(pathsOf(withEntry(rule, S, ["other/**"])), ["src/*.ts"]);
  });
});

describe("withEdits", () => {
  const RULE = '---\npaths:\n  - "src/*.ts"\n---\n\n# Tokens\n\n- One.\n- Two:\n  with more.\n\n## Pools\n\nA paragraph\nof two lines.\n';

  it("replaces an entry by several bullets in its place", () => {
    assert.equal(withEdits("- One.\n- Two.\n- Three.\n", new Map([[1, ["Two a.", "Two b."]]])), "- One.\n- Two a.\n- Two b.\n- Three.\n");
  });

  it("replaces every line of an entry of several lines, a paragraph by a bullet", () => {
    assert.equal(withEdits(RULE, new Map([[8, ["Two."]], [13, ["One line."]]])), '---\npaths:\n  - "src/*.ts"\n---\n\n# Tokens\n\n- One.\n- Two.\n\n## Pools\n\n- One line.\n');
  });

  it("removes an entry mapped to no sentence, the frontmatter and the headings kept", () => {
    assert.equal(withEdits(RULE, new Map([[8, []]])), '---\npaths:\n  - "src/*.ts"\n---\n\n# Tokens\n\n- One.\n\n## Pools\n\nA paragraph\nof two lines.\n');
    assert.equal(withEdits(RULE, new Map([[13, []]])), '---\npaths:\n  - "src/*.ts"\n---\n\n# Tokens\n\n- One.\n- Two:\n  with more.\n\n## Pools\n\n');
  });

  it("leaves no run of blank lines where an entry between blank lines went", () => {
    assert.equal(withEdits("# T\n\n- One.\n\nMiddle.\n\n- Three.\n", new Map([[4, []]])), "# T\n\n- One.\n\n- Three.\n");
  });

  it("removes a bullet with the code block under it", () => {
    assert.equal(withEdits("- Start it:\n  ```\n  make up\n  ```\n  Wait for it.\n- Two.\n", new Map([[0, []]])), "- Two.\n");
  });

  it("is null once no entry is left: the file holds nothing to read", () => {
    assert.equal(withEdits('---\npaths:\n  - "a"\n---\n\n# T\n\n- One.\n', new Map([[7, []]])), null);
    assert.equal(withEdits("- One.\n- Two.\n", new Map([[0, []], [1, []]])), null);
  });

  it("keeps a file that still holds a code block, a table or any other line to read, with no entry left", () => {
    assert.equal(withEdits("# T\n\n- One.\n\n```sh\nnpm test\n```\n", new Map([[2, []]])), "# T\n\n```sh\nnpm test\n```\n");
    assert.equal(withEdits('---\npaths:\n  - "a"\n---\n\n- One.\n\n~~~\nx\n~~~\n', new Map([[5, []]])), '---\npaths:\n  - "a"\n---\n\n~~~\nx\n~~~\n');
  });

  it("is null for a file left with a frontmatter, headings and blank lines alone", () => {
    assert.equal(withEdits('---\npaths:\n  - "a"\n---\n\n# T\n\n## Part\n\n- One.\n\n### Deep\n', new Map([[9, []]])), null);
    assert.equal(withEdits("- One.\n", new Map([[0, []]])), null);
  });

  it("keeps the CRLF line ends of the file", () => {
    assert.equal(withEdits("# T\r\n\r\n- One.\r\n- Two.\r\n", new Map([[2, ["Uno.", "Eins."]]])), "# T\r\n\r\n- Uno.\r\n- Eins.\r\n- Two.\r\n");
  });

  it("an edit on a line where no entry starts changes nothing", () => {
    assert.equal(withEdits(RULE, new Map([[9, []], [5, ["x"]], [99, []]])), RULE);
  });

  for (const [what, text] of [
    ["a rule", RULE],
    ["a file with no last line end", "# T\n\n- One."],
    ["a file of CRLF line ends", "# T\r\n\r\n- One.\r\n"],
    ["a file with two blank lines in a row", "# T\n\n\n- One.\n\n\n## Part\n\n- Two.\n"],
  ])
    it(`returns ${what} as it is with no edit`, () => assert.equal(withEdits(text, new Map()), text));

  it("leaves the lines of the file it does not edit as they are, blank lines of a code block too", () => {
    const code = "```py\ndef a():\n    pass\n\n\ndef b():\n    pass\n```\n";
    assert.equal(withEdits(`- One.\n- Two.\n\n${code}`, new Map([[0, []]])), `- Two.\n\n${code}`);
  });
});

describe("ruleFileFor", () => {
  const DIR = ".claude/rules/viber";

  it("is a new rule named after the class when no rule holds exactly the globs", () => {
    const rules = new Map([[`${DIR}/git-calls.md`, ["src/**/*.ts"]], [`${DIR}/wide.md`, ["src/**/*.ts", "lib/**"]], [`${DIR}/none.md`, []]]);
    assert.equal(ruleFileFor("stale-cache-entry", ["src/**/*.ts", "tests/**"], rules), `${DIR}/stale-cache-entry.md`);
    assert.equal(ruleFileFor("stale-cache-entry", ["lib/**"], rules), `${DIR}/stale-cache-entry.md`);
    assert.equal(ruleFileFor("stale-cache-entry", ["src/**/*.ts"], new Map()), `${DIR}/stale-cache-entry.md`);
  });

  it("is the rule holding exactly those globs, in any order", () => {
    const rules = new Map([[`${DIR}/git-calls.md`, ["src/**/*.ts"]], [`${DIR}/wide.md`, ["src/**/*.ts", "lib/**"]]]);
    assert.equal(ruleFileFor("stale-cache-entry", ["lib/**", "src/**/*.ts"], rules), `${DIR}/wide.md`);
    assert.equal(ruleFileFor("stale-cache-entry", ["src/**/*.ts"], rules), `${DIR}/git-calls.md`);
  });

  it("takes a free name when a rule of other globs bears that of the class", () => {
    const rules = new Map([[`${DIR}/stale-cache-entry.md`, ["lib/**"]]]);
    assert.equal(ruleFileFor("stale-cache-entry", ["src/**"], rules), `${DIR}/stale-cache-entry-2.md`);
    rules.set(`${DIR}/stale-cache-entry-2.md`, ["docs/**"]);
    assert.equal(ruleFileFor("stale-cache-entry", ["src/**"], rules), `${DIR}/stale-cache-entry-3.md`);
    assert.equal(ruleFileFor("stale-cache-entry", ["lib/**"], rules), `${DIR}/stale-cache-entry.md`);
  });

  it("names the rule of a class that opens on check- rule-<class>, so that it is no rule file of a check", () => {
    assert.equal(ruleFileFor("check-result-ignored", ["src/**"], new Map()), `${DIR}/rule-check-result-ignored.md`);
    assert.equal(ruleFileFor("check-result-ignored", ["src/**"], new Map([[`${DIR}/rule-check-result-ignored.md`, ["lib/**"]]])), `${DIR}/rule-check-result-ignored-2.md`);
    assert.equal(ruleFileFor("checks-never-run", ["src/**"], new Map()), `${DIR}/checks-never-run.md`);
  });

  it("takes a brace group of the globs for the globs it stands for", () => {
    const rules = new Map([[`${DIR}/scripts.md`, ["src/**/*.ts", "src/**/*.tsx"]]]);
    assert.equal(ruleFileFor("stale-cache-entry", ["src/**/*.{ts,tsx}"], rules), `${DIR}/scripts.md`);
    assert.equal(ruleFileFor("stale-cache-entry", ["src/**/*.{ts,js}"], rules), `${DIR}/stale-cache-entry.md`);
  });

  it("is a file that holds entries whatever the class is called, one whose name opens on check- too", () => {
    for (const name of ["stale-cache-entry", "check-result-ignored", "check-skipped-silently"]) {
      const file = ruleFileFor(name, ["src/**"], new Map());
      assert.ok(isRule(file) && isProseFile(file), `${file} is no rule: its entry is never counted, audited or cleaned, and clean offers to delete it with the rule files of checks`);
    }
  });
});

describe("which files hold entries", () => {
  // [path, a rule of viber/, a file of entries]
  const TABLE: Array<[string, boolean, boolean]> = [
    [".claude/rules/viber/git-calls.md", true, true],
    [".claude/rules/viber/checks.md", true, true],
    [".claude/rules/viber/check-git-env.md", false, false],
    [".claude/rules/viber/check-.md", true, true],
    [".claude/rules/viber/sub/git-calls.md", false, false],
    [".claude/rules/viber/notes.txt", false, false],
    [".claude/rules/main.md", false, false],
    [".claude/rules/team/style.md", false, false],
    ["src/.claude/rules/viber/a.md", false, false],
    ["src/CLAUDE.md", false, true],
    ["src/api/CLAUDE.testing.md", false, true],
    ["CLAUDE.md", false, false],
    ["CLAUDE.testing.md", false, true],
    [".claude/CLAUDE.md", false, false],
    [".claude/CLAUDE.local.md", false, false],
    ["CLAUDE.local.md.bak", false, false],
    ["CLAUDE.local.md", false, false],
    ["src/CLAUDE.local.md", false, false],
    ["src/README.md", false, false],
    ["PROJECT.ARCH.md", false, false],
  ];
  for (const [path, rule, prose] of TABLE)
    it(`${path}: ${rule ? "a rule" : "no rule"}, ${prose ? "holds entries" : "holds none"}`, () => assert.deepEqual([isRule(path), isProseFile(path)], [rule, prose]));

  it("a repository holds at most 20 entries", () => assert.equal(LIMIT, 20));
});
