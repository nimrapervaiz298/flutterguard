import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { resetScanners } from "../src/scanner";
import { findBloat } from "../src/bloat";

const longMethod =
  "class A {\n  Widget build(BuildContext context) {\n" + "    final x = 1;\n".repeat(100) + "    return Container();\n  }\n}\n";
  
function write(root: string, rel: string): void {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, longMethod);
}

function found(rels: string[]): string[] {
  // the project folder itself is called "test" on purpose: only folders inside the project count
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "fg-bloat-"));
  const root = path.join(base, "test");
  try {
    for (const r of rels) write(root, r);
    resetScanners();
    return findBloat(root, 80).map((r) => path.relative(root, r.file).replace(/\\/g, "/")).sort();
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
}

test("a long method in lib is still reported, even when the project folder is called test", () => {
  assert.deepEqual(found(["lib/a.dart"]), ["lib/a.dart"]);
});

test("files under test folders and *_test.dart are skipped", () => {
  assert.deepEqual(found(["lib/a.dart", "test/unit/a_test.dart", "integration_test/a.dart", "lib/b_test.dart"]), ["lib/a.dart"]);
});

test("files under a generated folder are skipped", () => {
  assert.deepEqual(found(["lib/a.dart", "lib/generated/intl/messages_en.dart"]), ["lib/a.dart"]);
});

test("a folder that only contains the word test in its name is not skipped", () => {
  assert.deepEqual(found(["lib/contest/a.dart", "lib/latest/b.dart"]), ["lib/contest/a.dart", "lib/latest/b.dart"]);
});