import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

test("text report shows the message and the fix under each finding", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  fs.writeFileSync(path.join(dir, "lib", "a.dart"), "Future<void> f() async {\n  await FirebaseFirestore.instance.collection('products').get();\n}\n");
  const out = execFileSync(process.execPath, [path.resolve("bin/flutterguard.js"), "report", dir, "--no-analyze"], { encoding: "utf8" });
  assert.match(out, /Reads a whole Firestore collection/);
  assert.match(out, /Fix: Add limit\(\)/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("text report says how many findings are not listed", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  fs.writeFileSync(path.join(dir, "lib", "a.dart"), "Future<void> f(String uid) async {\n  await FirebaseFirestore.instance.collection('users').doc(uid).collection('cart').get();\n}\n");
  const out = execFileSync(process.execPath, [path.resolve("bin/flutterguard.js"), "report", dir, "--no-analyze"], { encoding: "utf8" });
  assert.match(out, /1 finding\(s\) not listed/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("more than 15 in a group are counted, and --all lists them", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  fs.mkdirSync(path.join(dir, "lib"));
  for (let i = 0; i < 17; i++) {
    fs.writeFileSync(path.join(dir, "lib", "a" + i + ".dart"), "Future<void> f() async {\n  await FirebaseFirestore.instance.collection('products').get();\n}\n");
  }
  const run = (...extra: string[]) => execFileSync(process.execPath, [path.resolve("bin/flutterguard.js"), "report", dir, "--no-analyze", ...extra], { encoding: "utf8" });
  assert.match(run(), /2 finding\(s\) not listed/);
  const all = run("--all");
  assert.equal(all.match(/perf\/firestore-unbounded-read/g)?.length, 17);
  assert.doesNotMatch(all, /not listed/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a folder without Dart files gets a warning", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fg-"));
  const out = execFileSync(process.execPath, [path.resolve("bin/flutterguard.js"), "report", dir, "--no-analyze"], { encoding: "utf8" });
  assert.match(out, /WARNING: no Dart files found/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("--version prints the package version", () => {
  const expected = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
  const out = execFileSync(process.execPath, [path.resolve("bin/flutterguard.js"), "--version"], { encoding: "utf8" });
  assert.equal(out.trim(), expected);
});
