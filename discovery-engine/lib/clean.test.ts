import { test } from "node:test";
import assert from "node:assert/strict";
import { dedupe, passesGate, redact } from "./clean.ts";
import type { Item } from "./types.ts";

const item = (text: string, over: Partial<Item> = {}): Item =>
  ({ id: text, source: "play_store", product: "gpay", date: "2026-01-01", rating: 1, text, url: "", ...over });

test("contact and payment details are removed", () => {
  const out = redact("mail a.b@x.co.in or pay ravi.k@okaxis, call +91 98765 43210, txn 412345678901, thanks @ravi_k");
  assert.equal(out, "mail [email] or pay [upi id], call [phone], txn [number], thanks [user]");
});
test("amounts and dates survive", () => {
  assert.equal(redact("I paid 12500 for 7 people on 25-12-2025"), "I paid 12500 for 7 people on 25-12-2025");
});
test("keeps shared-expense posts, in English and Hinglish", () => {
  assert.ok(passesGate(item("Please add split bill with my friends in groups")));
  assert.ok(passesGate(item("dost ke saath trip ka hisab rakhna mushkil hai")));
  assert.ok(passesGate(item("मेरे दोस्त ने पैसे वापस नहीं दिए")));
});
test("drops payment and cashback posts", () => {
  assert.ok(!passesGate(item("My payment failed and money was debited from bank account")));
  assert.ok(!passesGate(item("No cashback only better luck next time every day")));
  assert.ok(!passesGate(item("It loads in a split second for my family")));
});
test("any substantial Splitwise review passes, short praise does not", () => {
  assert.ok(passesGate(item("Only three entries a day now, uninstalling", { product: "splitwise" })));
  assert.ok(!passesGate(item("Nice app", { product: "splitwise" })));
});
test("same text from the same product is counted once", () => {
  assert.equal(dedupe([item("Great  app", { id: "1" }), item("great app", { id: "2" }), item("great app", { id: "3", product: "phonepe" })]).length, 2);
});
