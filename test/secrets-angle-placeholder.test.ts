import test from "node:test";
import assert from "node:assert/strict";
import { findSecretsInText, isPlaceholder } from "../src/secrets";

test("an angle-bracket value is a placeholder", () => {
  assert.equal(isPlaceholder("apiKey", "<api-key>"), true);
  assert.equal(isPlaceholder("apiSecretKey", "<api-secret-key>"), true);
});

test("an angle-bracket placeholder line is not reported", () => {
  const src = '      apiKey: "<api-key>",\n      apiSecretKey: "<api-secret-key>",\n';
  assert.deepEqual(findSecretsInText(src, "lib/services/firebase_service.dart"), []);
});

test("a value that only contains angle brackets inside is still reported", () => {
  const src = 'const apiKey = "abc<def>ghijklmnop";\n';
  assert.equal(findSecretsInText(src, "lib/a.dart").length, 1);
});

test("a real-looking key value is still reported", () => {
  const src = 'const apiKey = "k3Jd8sLq0Zp1Xv9TwR2m";\n';
  assert.equal(findSecretsInText(src, "lib/a.dart").length, 1);
});