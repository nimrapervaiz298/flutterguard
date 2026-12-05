import test from "node:test";
import assert from "node:assert/strict";
import { findPerfInText } from "../src/perf";

const rules = (code: string) => findPerfInText(code).map((f) => f.rule);

test("a subcollection of users/<uid> is not flagged", () => {
  const code = `
    final snapshot = await FirebaseFirestore.instance
        .collection('users')
        .doc(user.uid)
        .collection('addresses')
        .get();`;
  assert.deepEqual(rules(code), []);
});

test("same with a field holding firestore and currentUser", () => {
  const code = `
    final snapshot = await _firestore
        .collection('users')
        .doc(FirebaseAuth.instance.currentUser!.uid)
        .collection('wishlist')
        .get();`;
  assert.deepEqual(rules(code), []);
});

test("control: messages under a chat document are still flagged", () => {
  const code = `
    final snapshot = await FirebaseFirestore.instance
        .collection('chats')
        .doc(chatId)
        .collection('messages')
        .get();`;
  assert.deepEqual(rules(code), ["firestore-unbounded-read"]);
});

test("control: a subcollection of users/<non-uid id> is still flagged", () => {
  const code = `
    final snapshot = await FirebaseFirestore.instance
        .collection('users')
        .doc(someId)
        .collection('posts')
        .get();`;
  assert.deepEqual(rules(code), ["firestore-unbounded-read"]);
});

test("control: a top-level collection read is still flagged", () => {
  const code = `
    final snapshot = await FirebaseFirestore.instance
        .collection('users')
        .get();`;
  assert.deepEqual(rules(code), ["firestore-unbounded-read"]);
});