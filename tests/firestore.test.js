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
