import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const run = (only: string) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  fs.writeFileSync(path.join(dir, "lib", "a.dart"), "Future<void> f() async {\n  await FirebaseFirestore.instance.collection('products').get();\n}\nfinal h = {'Authorization': 'Bearer $secretKey'};\n");
  const r = spawnSync(process.execPath, [path.resolve("bin/flutterguard.js"), "report", dir, "--no-analyze", "--only", only], { encoding: "utf8" });
  fs.rmSync(dir, { recursive: true, force: true });
  return r;
};

test("--only shows one group and says so", () => {
  const out = run("perf").stdout;
  assert.match(out, /Showing only: perf/);
  assert.match(out, /perf\/firestore-unbounded-read/);
  assert.doesNotMatch(out, /secrets\/client-side-secret|Ignored by/);
});

test("--only with an unknown name fails instead of looking clean", () => {
  const r = run("prf");
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--only must be one of/);
});
