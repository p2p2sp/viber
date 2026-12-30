/*
 * rules-owner: the target a rule belongs to and the bytes each target may add.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ownerOf, roomsOf } from "../../../../../viber/skills/rules/scripts/lib/rules-owner.ts";

describe("ownerOf", () => {
  const dirs = ["", "src", "src/ui"];

  it("counts a file for the innermost target alone", () => {
    assert.equal(ownerOf(["src/**"], ["src/a.ts", "src/ui/b.ts", "src/ui/c.ts"], dirs), 2);
  });

  it("takes the first target on a tie and none when no file matches", () => {
    assert.equal(ownerOf(["**/*.ts"], ["a.ts", "src/b.ts"], dirs), 0);
    assert.equal(ownerOf(["*.md"], ["a.ts"], dirs), -1);
  });
});

describe("roomsOf", () => {
  it("shares what is free in equal parts, rounded down", () => {
    assert.deepEqual(roomsOf(100, [0, 50, 10]), [33, 33, 33]);
  });

  it("splits an excess by the bytes owned, none for a target owning nothing", () => {
    assert.deepEqual(roomsOf(-100, [300, 100, 0]), [-75, -25, -0]);
    assert.deepEqual(roomsOf(-100, [0, 0]), [0, 0]);
  });
});
