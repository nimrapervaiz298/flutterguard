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

const open = (name: string) => `    match /${name}/{id} {\n      allow read: if true;\n    }\n`;
const locked = (name: string) => `    match /${name}/{id} {\n      allow read: if true;\n      allow write: if false;\n    }\n`;
const rules = (blocks: string[]) =>
  `rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n${blocks.join("")}  }\n}\n`;

function openIds(source: string): string[] {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-rid-"));
  try {
    fs.writeFileSync(path.join(dir, "pubspec.yaml"), "name: fixture\n");
    fs.writeFileSync(path.join(dir, "firestore.rules"), source);
    const r = buildReport(dir, deps, { analyze: false });
    return r.diagnostics
      .filter((d) => d.rule === "firestore-rules/open-access")
      .sort((a, b) => (a.location?.line ?? 0) - (b.location?.line ?? 0))
      .map((d) => d.id);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("three open reads in different blocks get three different ids", () => {
  const ids = openIds(rules([open("a"), open("b"), open("c")]));
  assert.equal(ids.length, 3);
  assert.equal(new Set(ids).size, 3);
});

test("locking the middle block removes its finding without changing the other ids", () => {
  const before = openIds(rules([open("a"), open("b"), open("c")]));
  const after = openIds(rules([open("a"), locked("b"), open("c")]));
  assert.equal(after.length, 2);
  assert.equal(after[0], before[0], "block a changed id");
  assert.equal(after[1], before[2], "block c changed id");
});

test("adding an open block above does not change the ids of the existing ones", () => {
  const before = openIds(rules([open("a"), open("b")]));
  const after = openIds(rules([open("z"), open("a"), open("b")]));
  assert.equal(after.length, 3);
  assert.equal(after[1], before[0], "block a changed id");
  assert.equal(after[2], before[1], "block b changed id");
});