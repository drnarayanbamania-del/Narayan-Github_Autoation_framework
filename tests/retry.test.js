import test from "node:test";
import assert from "node:assert/strict";
import { withRetry } from "../src/retry.js";

test("returns result on first successful attempt", async () => {
  assert.equal(await withRetry(async () => "ok"), "ok");
});
test("retries transient failures then succeeds", async () => {
  let calls = 0; const delays = [];
  const result = await withRetry(async () => { calls += 1; if (calls < 3) throw new Error("temporary"); return "recovered"; },
    { maxAttempts: 3, baseDelayMs: 10, random: () => 0, sleep: async (ms) => delays.push(ms) });
  assert.equal(result, "recovered"); assert.equal(calls, 3); assert.deepEqual(delays, [5, 10]);
});
test("does not retry permanent failures", async () => {
  let calls = 0;
  await assert.rejects(() => withRetry(async () => { calls += 1; throw new Error("permanent"); },
    { maxAttempts: 4, shouldRetry: () => false, sleep: async () => {} }), /permanent/);
  assert.equal(calls, 1);
});
test("rejects invalid maxAttempts", async () => {
  await assert.rejects(() => withRetry(async () => true, { maxAttempts: 0 }), /maxAttempts/);
});
