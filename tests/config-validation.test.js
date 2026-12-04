import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateConfig } from "../src/config-validation.js";

const validConfig = JSON.parse(await readFile(new URL("../ngaf.config.json", import.meta.url), "utf8"));
test("accepts the repository NGAF configuration", () => assert.equal(validateConfig(validConfig), true));
test("rejects duplicate job IDs", () => {
  const config = structuredClone(validConfig);
  config.jobs.push({ ...config.jobs[0] });
  assert.throws(() => validateConfig(config), /duplicate job id/);
});
test("rejects job module path traversal", () => {
  const config = structuredClone(validConfig);
  config.jobs[0].module = "./src/jobs/../../secrets.js";
  assert.throws(() => validateConfig(config), /module must point inside/);
});
test("rejects unsafe retry limits", () => {
  const config = structuredClone(validConfig);
  config.defaults.retry.maxAttempts = 99;
  assert.throws(() => validateConfig(config), /maxAttempts/);
});
