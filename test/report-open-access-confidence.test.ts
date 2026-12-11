import test from "node:test";
import assert from "node:assert/strict";
import { fromRules } from "../src/report";

const f = (rule: string) =>
  ({ rule, line: 3, methods: ["read"], block: "/a/{id}", scope: "narrow", message: "x" }) as any;

test("open-access is a hint: its labelled precision is about 9 percent", () => {
  assert.equal(fromRules(f("open-access"), "/p/firestore.rules", "/p").confidence, "low");
});

test("auth-only-write confidence is unchanged", () => {
  assert.equal(fromRules(f("auth-only-write"), "/p/firestore.rules", "/p").confidence, "low");
});