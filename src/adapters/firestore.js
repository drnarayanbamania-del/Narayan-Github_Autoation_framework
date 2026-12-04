import { randomUUID } from "node:crypto";

export function createFirestoreRunStore(firestore, options = {}) {
  const collectionName = options.collectionName ?? "ngaf_job_runs";
  if (!firestore || typeof firestore.collection !== "function") {
    throw new TypeError("A valid Firestore client is required.");
  }
  return {
    async recordRun(record) {
      const id = record.id ?? randomUUID();
      const payload = {
        ...record,
        id,
        recordedAt: new Date().toISOString()
      };
      await firestore.collection(collectionName).doc(id).set(payload);
      return id;
    }
  };
}

export async function createFirestoreRunStoreFromEnv(env = process.env) {
  const projectId = env.FIREBASE_PROJECT_ID || env.GOOGLE_CLOUD_PROJECT;
  if (!projectId) throw new Error("Set FIREBASE_PROJECT_ID (or GOOGLE_CLOUD_PROJECT) to enable Firestore persistence.");

  const { initializeApp, applicationDefault, cert, getApps } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");

  let credential = applicationDefault();
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    let serviceAccount;
    try {
      serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    } catch {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must contain valid JSON.");
    }
    credential = cert(serviceAccount);
  }

  const appName = `ngaf-${projectId}`;
  const app = getApps().find((item) => item.name === appName)
    ?? initializeApp({ credential, projectId }, appName);
  return createFirestoreRunStore(getFirestore(app), {
    collectionName: env.NGAF_FIRESTORE_COLLECTION || "ngaf_job_runs"
  });
}
