import test from "node:test";
import assert from "node:assert/strict";
import { createFirestoreRunStore } from "../src/adapters/firestore.js";

test("writes job-run record to configured Firestore collection", async () => {
  let written;
  let usedCollection;
  const firestore = {
    collection(name) {
      usedCollection = name;
      return { doc(id) { return { async set(value) { written = { id, value }; } }; } };
    }
  };
  const store = createFirestoreRunStore(firestore, { collectionName: "test_runs" });
  const id = await store.recordRun({ projectId: "demo", jobId: "check", status: "success" });
  assert.equal(usedCollection, "test_runs");
  assert.equal(written.id, id);
  assert.equal(written.value.projectId, "demo");
  assert.equal(written.value.status, "success");
  assert.ok(written.value.recordedAt);
});

test("rejects invalid Firestore client", () => {
  assert.throws(() => createFirestoreRunStore(null), /valid Firestore client/);
});


test("surfaces Firestore permission errors without hiding the original code", async () => {
  const denied = Object.assign(new Error("permission denied"), { code: 7 });
  const store = createFirestoreRunStore({
    collection() { return { doc() { return { async set() { throw denied; } }; } }; }
  });
  await assert.rejects(() => store.recordRun({ projectId: "demo", jobId: "check" }), error => {
    assert.equal(error, denied);
    assert.equal(error.code, 7);
    return true;
  });
});

test("uses a supplied stable run ID for repeatable writes", async () => {
  const writes = [];
  const store = createFirestoreRunStore({
    collection(name) {
      assert.equal(name, "ngaf_job_runs");
      return { doc(id) { return { async set(value) { writes.push({ id, value }); } }; } };
    }
  });
  const record = { id: "stable-job-attempt-001", projectId: "demo", jobId: "check", status: "success" };
  const first = await store.recordRun(record);
  const second = await store.recordRun(record);
  assert.equal(first, second);
  assert.equal(writes.length, 2);
  assert.deepEqual(writes.map(write => write.id), [first, first]);
});

test("concurrent writes with the same stable ID target the same Firestore document", async () => {
  const ids = [];
  const store = createFirestoreRunStore({
    collection() {
      return { doc(id) { ids.push(id); return { async set() {} }; } };
    }
  });
  const record = { id: "concurrent-stable-id", projectId: "demo", jobId: "check" };
  const result = await Promise.all([store.recordRun(record), store.recordRun(record)]);
  assert.deepEqual(result, ["concurrent-stable-id", "concurrent-stable-id"]);
  assert.deepEqual(ids, ["concurrent-stable-id", "concurrent-stable-id"]);
});
