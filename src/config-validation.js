const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const fail = (message) => { throw new TypeError(`Invalid ngaf.config.json: ${message}`); };

export function validateConfig(config) {
  if (!isObject(config)) fail("root must be an object");
  if (!isObject(config.project)) fail("project must be an object");
  for (const key of ["id", "name"]) {
    if (typeof config.project[key] !== "string" || !config.project[key].trim()) fail(`project.${key} must be a non-empty string`);
  }
  if (!isObject(config.defaults)) fail("defaults must be an object");
  if (typeof config.defaults.stopOnError !== "boolean") fail("defaults.stopOnError must be boolean");
  if (!isObject(config.defaults.retry)) fail("defaults.retry must be an object");
  validateRetry(config.defaults.retry, "defaults.retry");
  if (config.persistence !== undefined) {
    if (!isObject(config.persistence)) fail("persistence must be an object");
    if (config.persistence.firestore !== undefined) {
      const firestore = config.persistence.firestore;
      if (!isObject(firestore)) fail("persistence.firestore must be an object");
      if (typeof firestore.enabled !== "boolean") fail("persistence.firestore.enabled must be boolean");
      if (firestore.collection !== undefined && (typeof firestore.collection !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(firestore.collection))) {
        fail("persistence.firestore.collection must be a valid collection name");
      }
    }
  }
  if (!Array.isArray(config.jobs)) fail("jobs must be an array");
  const ids = new Set();
  for (const [index, job] of config.jobs.entries()) {
    const prefix = `jobs[${index}]`;
    if (!isObject(job)) fail(`${prefix} must be an object`);
    if (typeof job.id !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(job.id)) fail(`${prefix}.id is invalid`);
    if (ids.has(job.id)) fail(`duplicate job id "${job.id}"`);
    ids.add(job.id);
    if (typeof job.enabled !== "boolean") fail(`${prefix}.enabled must be boolean`);
    if (typeof job.module !== "string" || !job.module.startsWith("./src/jobs/") || job.module.includes("..")) fail(`${prefix}.module must point inside ./src/jobs/`);
    if (typeof job.schedule !== "string" || !job.schedule.trim()) fail(`${prefix}.schedule must be a non-empty string`);
    if (job.retry !== undefined) validateRetry(job.retry, `${prefix}.retry`);
  }
  return true;
}

function validateRetry(retry, label) {
  if (!isObject(retry)) fail(`${label} must be an object`);
  if (retry.maxAttempts !== undefined && (!Number.isInteger(retry.maxAttempts) || retry.maxAttempts < 1 || retry.maxAttempts > 10)) fail(`${label}.maxAttempts must be an integer from 1 to 10`);
  for (const key of ["baseDelayMs", "maxDelayMs"]) {
    if (retry[key] !== undefined && (!Number.isFinite(retry[key]) || retry[key] < 0 || retry[key] > 300000)) fail(`${label}.${key} must be between 0 and 300000`);
  }
}
