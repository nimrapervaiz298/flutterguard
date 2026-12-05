import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

const rules = (code: string) => findPerfInText(code).map((f) => f.rule);
const LOOP = ["sequential-await-in-loop"];

test("batch chunking loop (i += 400) with await batch.commit() is not flagged", () => {
  const code = `
    for (int i = 0; i < ops.length; i += 400) {
      final batch = db.batch();
      for (int j = i; j < i + 400; j++) { ops[j](batch); }
      await batch.commit();
    }`;
  assert.deepEqual(rules(code), []);
});

test("chunking with a const chunk size variable is not flagged", () => {
  const code = `
    const batchSize = 500;
    for (var start = 0; start < docs.length; start += batchSize) {
      final batch = db.batch();
      await batch.commit();
    }`;
  assert.deepEqual(rules(code), []);
});

test("local notification plugin awaits only are not flagged", () => {
  const code = `
    for (final task in upcoming) {
      await _plugin.zonedSchedule(id: task.id, title: task.title);
    }`;
  assert.deepEqual(rules(code), []);
});

test("control: one Firestore read per id is still flagged", () => {
  const code = `
    for (final id in ids) {
      final d = await db.collection('c').doc(id).get();
    }`;
  assert.deepEqual(rules(code), LOOP);
});

test("control: batch.commit() in a loop over items (not stepped by a chunk size) is still flagged", () => {
  const code = `
    for (final item in items) {
      final batch = db.batch();
      batch.set(ref, item);
      await batch.commit();
    }`;
  assert.deepEqual(rules(code), LOOP);
});

test("control: await mixing a plugin call and a Firestore read is still flagged", () => {
  const code = `
    for (final id in ids) {
      await _plugin.cancel(id: id);
      final d = await db.collection('c').doc(id).get();
    }`;
  assert.deepEqual(rules(code), LOOP);
});