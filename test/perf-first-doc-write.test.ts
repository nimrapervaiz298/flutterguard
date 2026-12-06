import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

const rules = (code: string) => findPerfInText(code).map((f) => f.rule);

test("docs.first update after a whole-collection read is flagged as wrong-document", () => {
  const code = `
    final snapshot = await _firestore.collection('users').doc(uid).collection('cart').get();
    if (snapshot.docs.isNotEmpty) {
      await snapshot.docs.first.reference.update({'quantity': q});
    }`;
  assert.ok(rules(code).includes("first-doc-write-unfiltered"));
});

test("docs.first delete after a whole-collection read is flagged", () => {
  const code = `
    final s = await db.collection('c').get();
    await s.docs.first.reference.delete();`;
  assert.ok(rules(code).includes("first-doc-write-unfiltered"));
});

test("control: where + limit(1) before docs.first update is not flagged", () => {
  const code = `
    final snapshot = await cartRef.where('product.id', isEqualTo: id).limit(1).get();
    await snapshot.docs.first.reference.update({'quantity': q});`;
  assert.ok(!rules(code).includes("first-doc-write-unfiltered"));
});

test("control: where only (no limit) before docs.first update is not flagged", () => {
  const code = `
    final s = await db.collection('users').where('uid', isEqualTo: id).get();
    await s.docs.first.reference.update({'a': 1});`;
  assert.ok(!rules(code).includes("first-doc-write-unfiltered"));
});

test("control: docs.first read only (no write) is not flagged", () => {
  const code = `
    final s = await db.collection('c').get();
    final id = s.docs.first.id;`;
  assert.ok(!rules(code).includes("first-doc-write-unfiltered"));
});