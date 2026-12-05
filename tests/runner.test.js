import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runJobs, sanitizeErrorMessage } from "../src/runner.js";

test("dry run skips job execution and does not initialize or write Firestore", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ngaf-dry-run-"));
  try {
    await mkdir(path.join(root, "src", "jobs"), { recursive: true });
    await writeFile(path.join(root, "src", "jobs", "sample.js"),
      'export async function run() { throw new Error("job must not execute during dry run"); }');
    await writeFile(path.join(root, "ngaf.config.json"), JSON.stringify({
      project: { id: "test", name: "Test" },
      defaults: { stopOnError: false, retry: { maxAttempts: 1 } },
      persistence: { firestore: { enabled: true, collection: "test_runs" } },
      jobs: [{ id: "sample", enabled: true, module: "./src/jobs/sample.js", schedule: "manual" }]
    }));
    let factoryCalls = 0;
    await runJobs({
      dryRun: true,
      root,
      createRunStore: async () => {
        factoryCalls += 1;
        return { recordRun: async () => { throw new Error("must not persist"); } };
      }
    });
    assert.equal(factoryCalls, 0);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("sanitizes configured secrets and bearer tokens from persisted error messages", () => {
  const safe = sanitizeErrorMessage(
    "request failed with api-key super-secret-value and Bearer abc.def.ghi",
    { API_KEY: "super-secret-value" }
  );
  assert.doesNotMatch(safe, /super-secret-value|abc\.def\.ghi/);
  assert.match(safe, /\[REDACTED\]/);
});
