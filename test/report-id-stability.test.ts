import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildReport } from "../src/report";

const deps = {
  findSecrets: () => [],
  findBloat: () => [],
  runAnalyze: () => ({ ran: false, reason: "", issues: [] }),
  tierOf: () => "style",
} as any;

const head = "import 'package:cloud_firestore/cloud_firestore.dart';\n\n";
const fn = (name: string) =>
  `Future<void> ${name}(FirebaseFirestore db, List<String> ids) async {\n` +
  `  for (final ${name}Id in ids) {\n` +
  `    await db.collection('items').doc(${name}Id).get();\n` +
  `  }\n` +
  `}\n\n`;

function seqIds(source: string): string[] {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-id-"));
  try {
    fs.writeFileSync(path.join(dir, "pubspec.yaml"), "name: fixture\n");
    fs.mkdirSync(path.join(dir, "lib"), { recursive: true });
    fs.writeFileSync(path.join(dir, "lib", "a.dart"), source);
    const r = buildReport(dir, deps, { analyze: false });
    return r.diagnostics
      .filter((d) => d.rule === "perf/sequential-await-in-loop")
      .sort((a, b) => (a.location?.line ?? 0) - (b.location?.line ?? 0))
      .map((d) => d.id);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("two sequential findings in one file get different ids", () => {
  const ids = seqIds(head + fn("a") + fn("b"));
  assert.equal(ids.length, 2);
  assert.notEqual(ids[0], ids[1]);
});

test("adding a finding above does not change the ids of the existing ones", () => {
  const before = seqIds(head + fn("a") + fn("b"));
  const after = seqIds(head + fn("c") + fn("a") + fn("b"));
  assert.equal(after.length, 3);
  assert.equal(after[1], before[0], "finding in a() changed id");
  assert.equal(after[2], before[1], "finding in b() changed id");
});