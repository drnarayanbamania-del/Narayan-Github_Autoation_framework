import test from "node:test";
import assert from "node:assert/strict";
import { withRetry, isRetryableError } from "../src/retry.js";

test("returns result on first successful attempt", async () => {
  assert.equal(await withRetry(async () => "ok"), "ok");
});
test("retries transient failures then succeeds", async () => {
  let calls = 0; const delays = [];
  const result = await withRetry(async () => { calls += 1; if (calls < 3) { const e = new Error("temporary"); e.code = "ETIMEDOUT"; throw e; } return "recovered"; },
    { maxAttempts: 3, baseDelayMs: 10, random: () => 0, sleep: async (ms) => delays.push(ms), shouldRetry: isRetryableError });
  assert.equal(result, "recovered"); assert.equal(calls, 3); assert.deepEqual(delays, [5, 10]);
});
test("does not retry permanent failures", async () => {
  let calls = 0;
  await assert.rejects(() => withRetry(async () => { calls += 1; throw Object.assign(new Error("denied"), { code: "PERMISSION_DENIED" }); },
    { maxAttempts: 4, shouldRetry: isRetryableError, sleep: async () => {} }), /denied/);
  assert.equal(calls, 1);
});
test("classifies common transient and permanent errors", () => {
  assert.equal(isRetryableError({ code: "UNAVAILABLE" }), true);
  assert.equal(isRetryableError({ status: 503 }), true);
  assert.equal(isRetryableError({ code: "PERMISSION_DENIED" }), false);
  assert.equal(isRetryableError({ code: "NOT_FOUND" }), false);
});
test("rejects invalid maxAttempts", async () => {
  await assert.rejects(() => withRetry(async () => true, { maxAttempts: 0 }), /maxAttempts/);
});
