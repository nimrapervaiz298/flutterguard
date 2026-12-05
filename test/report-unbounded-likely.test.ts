import test from "node:test";
import assert from "node:assert/strict";
import { fromPerf } from "../src/report";

const f = (collection?: string) => ({
  rule: "firestore-unbounded-read" as const,
  severity: "warning" as const,
  line: 1,
  message: "x",
  collection,
});
const conf = (collection?: string) => fromPerf(f(collection) as never, "/p/lib/a.dart", "/p").confidence;

test("a growing collection name is Likely", () => {
  for (const n of ["messages", "chats", "posts", "sessions", "calls"]) assert.equal(conf(n), "medium", n);
});

test("the name match is case-insensitive", () => {
  assert.equal(conf("Messages"), "medium");
});

test("other collections stay a Hint", () => {
  for (const n of ["specialties", "admins", "promoCodes", "friends", "coupons"]) assert.equal(conf(n), "low", n);
});

test("unknown collection name stays a Hint", () => {
  assert.equal(conf(undefined), "low");
});

test("a name that only contains the word is a Hint", () => {
  assert.equal(conf("messagesArchiveConfig"), "low");
});