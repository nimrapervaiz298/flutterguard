import { test } from "node:test";
import assert from "node:assert/strict";
import { findClientSecretUse } from "../src/clientSecret.js";

const lines = (src: string) => findClientSecretUse(src).map((h) => h.line);

test("secret key sent as a Bearer token", () => {
  assert.deepEqual(lines('final h = {\n  "Authorization": "Bearer $secretKey",\n};'), [2]);
});

test("salt key used to sign a request", () => {
  const src = "'${sha256.convert(utf8.encode(base64body + apiEndPoint + saltKey)).toString()}###$saltIndex';";
  assert.deepEqual(lines(src), [1]);
});

test("storage key names and regexes are not reported", () => {
  const src = [
    "static const String _pinSaltKey = 'pin_hash_salt';",
    "await _secureStorage.write(key: _pinSaltKey, value: salt);",
    "final RegExp _secretKeyPattern = RegExp('x');",
    'apiSecretKey: "<api-secret-key>",',
  ].join("\n");
  assert.deepEqual(lines(src), []);
});

test("user access tokens and commented lines are not reported", () => {
  const src = '"Authorization": "Bearer $accessToken",\n// "Authorization": "Bearer $secretKey",';
  assert.deepEqual(lines(src), []);
});