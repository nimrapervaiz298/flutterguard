import test from "node:test";
import assert from "node:assert/strict";
import { fromPerf } from "../src/report";

const f = (rule: string, line: number, anchorText: string, collection?: string) =>
  ({ rule, severity: "warning", line, message: "x", anchorText, collection }) as any;

test("sequential: same file and rule, different loop text gives different ids, and moving the line keeps the id", () => {
  const a = fromPerf(f("sequential-await-in-loop", 10, "for (final aId in ids) {"), "/p/lib/a.dart", "/p");
  const b = fromPerf(f("sequential-await-in-loop", 30, "for (final bId in ids) {"), "/p/lib/a.dart", "/p");
  const a2 = fromPerf(f("sequential-await-in-loop", 99, "for (final aId in ids) {"), "/p/lib/a.dart", "/p");
  assert.notEqual(a.id, b.id);
  assert.equal(a.id, a2.id);
});

test("unbounded-read: collection and line text both count", () => {
  const x = fromPerf(f("firestore-unbounded-read", 5, ".collection('cart')", "cart"), "/p/lib/a.dart", "/p");
  const y = fromPerf(f("firestore-unbounded-read", 9, "await db.collection('cart').get();", "cart"), "/p/lib/a.dart", "/p");
  assert.notEqual(x.id, y.id);
});