import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText, shouldCheckPerf } from "../src/perf";

const rules = (code: string) => findPerfInText(code).map((f) => f.rule);

test("collection-for in a widget list is not flagged (sheet item 15)", () => {
  const code = `
    SliverList.list(
      children: [
        for (Period p in Period.values)
          CupertinoListSection(header: Text(p.name)),
      ],
    );`;
  assert.deepEqual(rules(code), []);
});

test("a for loop without await is not flagged", () => {
  const code = `
    void f() {
      for (var i = 0; i < 3; i++) {
        print(i);
      }
    }`;
  assert.deepEqual(rules(code), []);
});

test("test and tool files are skipped (sheet items 12, 19, 27, 29)", () => {
  assert.equal(shouldCheckPerf("animations/test/misc/card_swipe_test.dart"), false);
  assert.equal(shouldCheckPerf("testing_app/integration_test/perf_test.dart"), false);
  assert.equal(shouldCheckPerf("tool/release.dart"), false);
});