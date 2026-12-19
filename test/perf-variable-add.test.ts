import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

const wrap = (body: string): string => "Future<void> f(db) async {\n" + body + "\n}\n";
const rules = (src: string): string[] => (findPerfInText(src) as any[]).map((x) => x.rule);

test("a variable holding the result of add() is a document reference, not a collection", () => {
  assert.deepEqual(rules(wrap("  final reference = await db.collection(paths.channels(g)).add(data);\n  final doc = await reference.get();")), []);
});

test("a collection with a nested call in its path is still followed", () => {
  assert.deepEqual(rules(wrap("  final ref = db.collection(paths.channels(g));\n  final s = await ref.get();")), ["firestore-unbounded-read"]);
});