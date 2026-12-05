import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { withRetry, isRetryableError } from "./retry.js";
import { validateConfig } from "./config-validation.js";

function log(level, message, details = {}) {
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), level, message, ...details }));
}

export function sanitizeErrorMessage(message, env = process.env) {
  let safe = String(message ?? "Unknown error");
  const secrets = new Set();
  for (const [key, value] of Object.entries(env ?? {})) {
    if (typeof value === "string" && value.length >= 4 &&
        /(secret|token|password|private|credential|api.?key)/i.test(key)) {
      secrets.add(value);
    }
  }
  if (typeof env?.FIREBASE_SERVICE_ACCOUNT_JSON === "string") {
    try {
      const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
      for (const value of [account.private_key, account.client_email, account.client_id]) {
        if (typeof value === "string" && value.length >= 4) secrets.add(value);
      }
    } catch { /* malformed credential JSON is handled by the credential adapter */ }
  }
  for (const secret of [...secrets].sort((a, b) => b.length - a.length)) {
    safe = safe.split(secret).join("[REDACTED]");
  }
  return safe
    .replace(/(Bearer\s+)[A-Za-z0-9._~+\/-]+=*/gi, "$1[REDACTED]")
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[REDACTED PRIVATE KEY]");
}

export async function runJobs({
  jobId,
  dryRun = false,
  env = process.env,
  root = process.cwd(),
  createRunStore
} = {}) {
  let config;
  try {
    config = JSON.parse(await readFile(path.join(root, "ngaf.config.json"), "utf8"));
  } catch (error) {
    throw new Error(`Unable to read or parse ngaf.config.json: ${error.message}`);
  }
  validateConfig(config);

  const selected = config.jobs.filter((job) => job.enabled && (!jobId || job.id === jobId));
  if (jobId && selected.length === 0) throw new Error(`No enabled job found with id "${jobId}".`);
  if (!selected.length) return log("warn", "No enabled jobs found.");

  // A dry run must not initialize external services or write persistence records.
  let runStore = null;
  if (!dryRun && config.persistence?.firestore?.enabled) {
    const factory = createRunStore ?? (await import("./adapters/firestore.js")).createFirestoreRunStoreFromEnv;
    runStore = await factory(env, {
      collectionName: config.persistence.firestore.collection
    });
    log("info", "Firestore run-history persistence enabled", {
      collection: config.persistence.firestore.collection || "ngaf_job_runs"
    });
  }

  log("info", "NGAF run started", { projectId: config.project.id, jobCount: selected.length, dryRun });
  const failures = [];
  for (const job of selected) {
    const startedAt = Date.now();
    let status = "success";
    let errorMessage = null;
    try {
      const moduleUrl = pathToFileURL(path.resolve(root, job.module)).href;
      const loaded = await import(moduleUrl);
      if (typeof loaded.run !== "function") throw new Error(`Job module ${job.module} must export async run(context).`);
      const context = {
        project: config.project, defaults: config.defaults, job, dryRun,
        log: (level, message, details = {}) => log(level, message, { jobId: job.id, ...details })
      };
      log("info", "Job started", { jobId: job.id });
      if (dryRun) log("info", "Dry run: job execution skipped", { jobId: job.id });
      else {
        const retry = { ...config.defaults.retry, ...job.retry };
        await withRetry(({ attempt, maxAttempts }) => {
          if (attempt > 1) log("warn", "Retrying job", { jobId: job.id, attempt, maxAttempts });
          return loaded.run(context);
        }, {
          maxAttempts: retry.maxAttempts ?? 1,
          baseDelayMs: retry.baseDelayMs ?? 500,
          maxDelayMs: retry.maxDelayMs ?? 10000,
          shouldRetry: isRetryableError
        });
      }
      log("info", "Job completed", { jobId: job.id, durationMs: Date.now() - startedAt });
    } catch (error) {
      status = "failed";
      errorMessage = sanitizeErrorMessage(error.message, env);
      failures.push({ jobId: job.id, message: errorMessage });
      log("error", "Job failed", { jobId: job.id, error: errorMessage });
    }

    if (runStore) {
      try {
        const record = {
          id: randomUUID(),
          projectId: config.project.id,
          projectName: config.project.name,
          jobId: job.id,
          status,
          startedAt: new Date(startedAt).toISOString(),
          finishedAt: new Date().toISOString(),
          durationMs: Date.now() - startedAt,
          dryRun,
          error: errorMessage
        };
        await withRetry(() => runStore.recordRun(record), {
          maxAttempts: 3,
          baseDelayMs: 250,
          maxDelayMs: 2000,
          shouldRetry: isRetryableError
        });
        log("info", "Job run saved to Firestore", { jobId: job.id });
      } catch (error) {
        const safeError = sanitizeErrorMessage(error.message, env);
        failures.push({ jobId: job.id, message: `Firestore persistence failed: ${safeError}` });
        log("error", "Could not save job run to Firestore", { jobId: job.id, error: safeError });
      }
    }
    if (status === "failed" && config.defaults.stopOnError) break;
  }
  log(failures.length ? "error" : "info", "NGAF run finished", { projectId: config.project.id, failedJobs: failures.length, failures });
  if (failures.length) throw new Error(`${failures.length} job(s) failed or could not be recorded.`);
}
