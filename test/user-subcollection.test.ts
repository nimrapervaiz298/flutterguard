import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildReport } from "../src/report";

const severities = (body: string) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  fs.writeFileSync(path.join(dir, "lib", "a.dart"), `Future<void> f(String uid) async {\n  ${body}\n}\n`);
  const deps = { findSecrets: () => [], findBloat: () => [], runAnalyze: () => { throw new Error("not used"); }, tierOf: () => "style" };
  const out = buildReport(dir, deps, { analyze: false }).diagnostics
    .filter((d) => d.rule === "perf/firestore-unbounded-read").map((d) => d.severity);
  fs.rmSync(dir, { recursive: true, force: true });
  return out;
};

test("a user's own subcollection is low", () => {
  assert.deepEqual(severities("final s = await FirebaseFirestore.instance.collection('users').doc(uid).collection('cart').get();"), ["low"]);
});

test("a top-level collection stays medium", () => {
  assert.deepEqual(severities("final s = await FirebaseFirestore.instance.collection('products').get();"), ["medium"]);
});
