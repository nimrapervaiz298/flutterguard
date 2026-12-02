import test from "node:test";
import assert from "node:assert/strict";
import { findRulesIssues } from "../src/firestore-rules";

const rules = (code: string) => findRulesIssues(code).map((f) => f.rule);

test("public read with write: if false is not flagged (public catalog)", () => {
  const code = `match /rooms/{id} {
    allow read: if true;
    allow write: if false;
  }`;
  assert.deepEqual(rules(code), []);
});

test("public read with admin-only write is not flagged", () => {
  const code = `
    function isAdmin() { return request.auth != null && request.auth.token.admin == true; }
    match /categories/{id} {
      allow read: if true;
      allow write: if isAdmin();
    }`;
  assert.deepEqual(rules(code), []);
});

test("public read with a login-only write is still flagged for the write", () => {
  const code = `match /posts/{id} {
    allow read: if true;
    allow write: if request.auth != null;
  }`;
  assert.deepEqual(rules(code), ["open-access", "auth-only-write"]);
});

test("public read with a public write is still flagged", () => {
  const code = `match /posts/{id} {
    allow read: if true;
    allow write: if true;
  }`;
  assert.ok(rules(code).includes("open-access"));
});

test("control: a read-only block (no write rule) is still flagged as before", () => {
  assert.deepEqual(rules("match /cats/{id} {\n  allow read;\n}"), ["open-access"]);
});