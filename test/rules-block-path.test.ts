import test from "node:test";
import assert from "node:assert/strict";
import { findRulesIssues } from "../src/firestore-rules";

const doc = (inner: string) =>
  `rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n${inner}  }\n}\n`;

test("each finding carries the path of its innermost match block", () => {
  const f: any[] = findRulesIssues(
    doc(
      "    match /a/{id} {\n      allow read: if true;\n    }\n" +
        "    match /listing_reviews/{reviewId} {\n      allow read: if true;\n    }\n",
    ),
  );
  assert.equal(f.length, 2);
  assert.equal(f[0].block, "/a/{id}");
  assert.equal(f[1].block, "/listing_reviews/{reviewId}");
});

test("a commented-out match block is not used as the path", () => {
  const f: any[] = findRulesIssues(
    doc("    // match /old/{id} {\n    match /b/{id} {\n      allow read: if true;\n    }\n"),
  );
  assert.equal(f.length, 1);
  assert.equal(f[0].block, "/b/{id}");
});