import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePasted } from "./paste.ts";

test("reads pasted posts and removes usernames", () => {
  const items = parsePasted("https://www.reddit.com/r/india/comments/abc/x/\n2026-11-02\nMy flatmate @rahul_k owes me\nfor rent on Splitwise\n---\n");
  assert.equal(items.length, 1);
  assert.equal(items[0].source, "reddit");
  assert.equal(items[0].product, "splitwise");
  assert.equal(items[0].text, "My flatmate [user] owes me for rent on Splitwise");
});
test("says what is wrong when a line is missing", () => {
  assert.throws(() => parsePasted("https://a.com/x\nMy flatmate owes me"), /Post 1: the second line/);
});
