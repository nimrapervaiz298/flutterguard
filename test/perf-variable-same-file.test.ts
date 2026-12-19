import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

const wrap = (body: string): string => "Future<void> f(db) async {\n" + body + "\n}\n";
const rules = (src: string): string[] => (findPerfInText(src) as any[]).map((x) => x.rule);

test("a collection kept in a variable, then read whole with get()", () => {
  assert.deepEqual(rules(wrap("  final ref = db.collection('products');\n  final s = await ref.get();")), ["firestore-unbounded-read"]);
});

test("old API: a variable collection read with getDocuments()", () => {
  assert.deepEqual(rules(wrap("  var ref = Firestore.instance.collection('products');\n  var s = await ref.getDocuments();")), ["firestore-unbounded-read"]);
});

test("a limit on the variable is not reported", () => {
  assert.deepEqual(rules(wrap("  final ref = db.collection('products');\n  final s = await ref.limit(10).get();")), []);
});

test("a variable defined twice is not guessed", () => {
  assert.deepEqual(rules(wrap("  final ref = db.collection('a');\n  final ref = db.collection('b');\n  final s = await ref.get();")), []);
});
