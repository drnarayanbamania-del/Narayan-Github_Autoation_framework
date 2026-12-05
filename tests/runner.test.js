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


test("rejects an unknown job ID before initializing persistence", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ngaf-unknown-job-"));
  try {
    await writeFile(path.join(root, "ngaf.config.json"), JSON.stringify({
      project: { id: "test", name: "Test" },
      defaults: { stopOnError: false, retry: { maxAttempts: 1 } },
      persistence: { firestore: { enabled: true, collection: "test_runs" } },
      jobs: [{ id: "known", enabled: true, module: "./src/jobs/known.js", schedule: "manual" }]
    }));
    let factoryCalls = 0;
    await assert.rejects(() => runJobs({
      jobId: "missing", root,
      createRunStore: async () => { factoryCalls += 1; return { recordRun: async () => {} }; }
    }), /No enabled job found/);
    assert.equal(factoryCalls, 0);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("does not select disabled jobs when running all jobs", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ngaf-disabled-job-"));
  try {
    await mkdir(path.join(root, "src", "jobs"), { recursive: true });
    await writeFile(path.join(root, "src", "jobs", "enabled.js"), 'export async function run() {}');
    await writeFile(path.join(root, "src", "jobs", "disabled.js"), 'throw new Error("disabled job was imported");');
    await writeFile(path.join(root, "ngaf.config.json"), JSON.stringify({
      project: { id: "test", name: "Test" },
      defaults: { stopOnError: false, retry: { maxAttempts: 1 } },
      jobs: [
        { id: "enabled", enabled: true, module: "./src/jobs/enabled.js", schedule: "manual" },
        { id: "disabled", enabled: false, module: "./src/jobs/disabled.js", schedule: "manual" }
      ]
    }));
    await runJobs({ root });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("records a missing job module as a failed run and continues when stopOnError is false", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ngaf-missing-module-"));
  try {
    await mkdir(path.join(root, "src", "jobs"), { recursive: true });
    await writeFile(path.join(root, "src", "jobs", "good.js"), 'export async function run() {}');
    await writeFile(path.join(root, "ngaf.config.json"), JSON.stringify({
      project: { id: "test", name: "Test" },
      defaults: { stopOnError: false, retry: { maxAttempts: 1 } },
      persistence: { firestore: { enabled: true, collection: "test_runs" } },
      jobs: [
        { id: "missing-module", enabled: true, module: "./src/jobs/not-found.js", schedule: "manual" },
        { id: "good", enabled: true, module: "./src/jobs/good.js", schedule: "manual" }
      ]
    }));
    const records = [];
    await assert.rejects(() => runJobs({
      root,
      createRunStore: async () => ({ recordRun: async record => records.push(record) })
    }), /1 job\(s\) failed/);
    assert.deepEqual(records.map(record => [record.jobId, record.status]), [
      ["missing-module", "failed"], ["good", "success"]
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("redacts Firebase service-account fields from error messages", () => {
  const credential = JSON.stringify({
    private_key: "-----BEGIN PRIVATE KEY-----\nexample-secret-key\n-----END PRIVATE KEY-----",
    client_email: "ngaf-runtime@example.iam.gserviceaccount.com",
    client_id: "1234567890123456"
  });
  const safe = sanitizeErrorMessage(
    "auth failed: ngaf-runtime@example.iam.gserviceaccount.com 1234567890123456",
    { FIREBASE_SERVICE_ACCOUNT_JSON: credential }
  );
  assert.doesNotMatch(safe, /ngaf-runtime@example|1234567890123456/);
  assert.match(safe, /\[REDACTED\]/);
});


test("stopOnError=true stops after the first failed job", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ngaf-stop-on-error-"));
  try {
    await mkdir(path.join(root, "src", "jobs"), { recursive: true });
    await writeFile(path.join(root, "src", "jobs", "bad.js"), 'export async function run() { throw new Error("expected failure"); }');
    await writeFile(path.join(root, "src", "jobs", "later.js"), 'export async function run() { throw new Error("later job must not run"); }');
    await writeFile(path.join(root, "ngaf.config.json"), JSON.stringify({
      project: { id: "test", name: "Test" },
      defaults: { stopOnError: true, retry: { maxAttempts: 1 } },
      jobs: [
        { id: "bad", enabled: true, module: "./src/jobs/bad.js", schedule: "manual" },
        { id: "later", enabled: true, module: "./src/jobs/later.js", schedule: "manual" }
      ]
    }));
    await assert.rejects(() => runJobs({ root }), /1 job\(s\) failed/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});


test("retries transient Firestore writes using the same stable record ID", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ngaf-firestore-retry-"));
  try {
    await mkdir(path.join(root, "src", "jobs"), { recursive: true });
    await writeFile(path.join(root, "src", "jobs", "ok.js"), 'export async function run() {}');
    await writeFile(path.join(root, "ngaf.config.json"), JSON.stringify({
      project: { id: "test", name: "Test" },
      defaults: { stopOnError: false, retry: { maxAttempts: 1 } },
      persistence: { firestore: { enabled: true, collection: "test_runs" } },
      jobs: [{ id: "ok", enabled: true, module: "./src/jobs/ok.js", schedule: "manual" }]
    }));
    const ids = [];
    let calls = 0;
    await runJobs({
      root,
      createRunStore: async () => ({
        recordRun: async record => {
          calls += 1;
          ids.push(record.id);
          if (calls === 1) throw Object.assign(new Error("temporary Firestore outage"), { code: "UNAVAILABLE" });
        }
      })
    });
    assert.equal(calls, 2);
    assert.ok(ids[0]);
    assert.equal(ids[0], ids[1]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("does not retry permanent Firestore permission errors", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ngaf-firestore-denied-"));
  try {
    await mkdir(path.join(root, "src", "jobs"), { recursive: true });
    await writeFile(path.join(root, "src", "jobs", "ok.js"), 'export async function run() {}');
    await writeFile(path.join(root, "ngaf.config.json"), JSON.stringify({
      project: { id: "test", name: "Test" },
      defaults: { stopOnError: false, retry: { maxAttempts: 1 } },
      persistence: { firestore: { enabled: true, collection: "test_runs" } },
      jobs: [{ id: "ok", enabled: true, module: "./src/jobs/ok.js", schedule: "manual" }]
    }));
    let calls = 0;
    await assert.rejects(() => runJobs({
      root,
      createRunStore: async () => ({
        recordRun: async () => {
          calls += 1;
          throw Object.assign(new Error("permission denied"), { code: "PERMISSION_DENIED" });
        }
      })
    }), /1 job\(s\) failed/);
    assert.equal(calls, 1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
