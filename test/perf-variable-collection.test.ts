import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

const rules = (src: string) => findPerfInText(src).map((f) => f.rule);

test("probe: new API, literal collection, get() is found", () => {
  const src = "Future<void> a(db) async {\n  final s = await db.collection('products').get();\n}\n";
  assert.deepEqual(rules(src), ["firestore-unbounded-read"]);
});

test("probe: old API getDocuments() on a literal collection", () => {
  const src = "Future<void> a(db) async {\n  final s = await db.collection('products').getDocuments();\n}\n";
  assert.deepEqual(rules(src), ["firestore-unbounded-read"]);
});

test("probe: old API snapshots() on a literal collection", () => {
  const src = "Stream<QuerySnapshot> a(db) {\n  return db.collection('products').snapshots();\n}\n";
  assert.deepEqual(rules(src), ["firestore-unbounded-read"]);
});

test("probe: collection held in a variable", () => {
  const src = "Future<void> a(db) async {\n  final ref = db.collection('products');\n  final s = await ref.get();\n}\n";
  assert.deepEqual(rules(src), ["firestore-unbounded-read"]);
});