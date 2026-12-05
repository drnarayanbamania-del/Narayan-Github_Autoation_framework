import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cliPath = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("CLI exits non-zero for an unknown job ID", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ngaf-cli-"));
  try {
    await writeFile(path.join(root, "ngaf.config.json"), JSON.stringify({
      project: { id: "test", name: "Test" },
      defaults: { stopOnError: false, retry: { maxAttempts: 1 } },
      jobs: [{ id: "known", enabled: true, module: "./src/jobs/known.js", schedule: "manual" }]
    }));
    const result = spawnSync(process.execPath, [cliPath, "unknown"], { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /No enabled job found/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("CLI dry-run flag is accepted and exits successfully for a valid job", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ngaf-cli-dry-"));
  try {
    await writeFile(path.join(root, "ngaf.config.json"), JSON.stringify({
      project: { id: "test", name: "Test" },
      defaults: { stopOnError: false, retry: { maxAttempts: 1 } },
      jobs: [{ id: "check", enabled: true, module: "./src/jobs/check.js", schedule: "manual" }]
    }));
    await (await import("node:fs/promises")).mkdir(path.join(root, "src", "jobs"), { recursive: true });
    await writeFile(path.join(root, "src", "jobs", "check.js"), 'export async function run() { throw new Error("dry-run must not execute"); }');
    const result = spawnSync(process.execPath, [cliPath, "check", "--dry-run"], { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Dry run: job execution skipped/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
