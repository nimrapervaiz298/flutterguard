import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

const wrap = (body: string): string => "Future<void> f(db) async {\n" + body + "\n}\n";

test("old getDocuments() on a whole subcollection is an unbounded read", () => {
  const f: any[] = findPerfInText(
    wrap("  var s = await followingRef.document(id).collection('userFollowing').getDocuments();"),
  );
  assert.equal(f.length, 1);
  assert.equal(f[0].rule, "firestore-unbounded-read");
  assert.equal(f[0].collection, "userFollowing");
});

test("old getDocuments() with limit(<number>) is not reported", () => {
  const f: any[] = findPerfInText(
    wrap("  var s = await ref.document(id).collection('userFollowing').limit(5).getDocuments();"),
  );
  assert.equal(f.length, 0);
});

test("old getDocuments() on a single document path is not reported", () => {
  const f: any[] = findPerfInText(
    wrap("  var s = await ref.collection('users').document(id).getDocuments();"),
  );
  assert.equal(f.length, 0);
});

test("old getDocuments() with only an isEqualTo filter is not reported", () => {
  const f: any[] = findPerfInText(
    wrap("  var s = await ref.collection('posts').where('ownerId', isEqualTo: id).getDocuments();"),
  );
  assert.equal(f.length, 0);
});

test("old getDocuments() with a range filter and no limit is a query-without-limit hint", () => {
  const f: any[] = findPerfInText(
    wrap("  var s = await ref.collection('users').where('name', isGreaterThanOrEqualTo: q).getDocuments();"),
  );
  assert.equal(f.length, 1);
  assert.equal(f[0].rule, "firestore-query-without-limit");
});