import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { it } from "node:test";

it("the index of the ui-designer references leaves no file out, bar the two preloaded ones", () => {
  const dir = new URL("../../../viber/skills/ui-designer/references/", import.meta.url);
  const named = [...readFileSync(new URL("index.md", dir), "utf8").matchAll(/^- `([^`]+)`/gm)].map((hit) => hit[1]);
  const files = readdirSync(dir).map((name) => name.replace(/\.md$/, "")).sort();
  assert.deepEqual(files, [...named, "anti-slop", "index"].sort());
});
