# Firebase / Firestore Setup (NGAF v0.3.0)

NGAF can optionally store one document per job execution in Cloud Firestore. Persistence is **off by default**. The framework does not create a Firebase project or obtain credentials for you.

## 1. Create a Firebase project
1. Open the Firebase console and create or select a project.
2. Enable Cloud Firestore and choose a region appropriate for your users and data residency needs.
3. Create a service account for a server-side workload, or use Google Application Default Credentials in a trusted Google Cloud runtime.

## 2. Configure credentials safely
For local development, set environment variables in your shell or an ignored `.env` file. For GitHub Actions, add repository secrets under **Settings → Secrets and variables → Actions**:
- `FIREBASE_PROJECT_ID`: Firebase / Google Cloud project ID.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: complete service-account JSON as a secret (recommended only if using a service-account key).
- `NGAF_FIRESTORE_COLLECTION`: optional; defaults to `ngaf_job_runs`.

Never commit service-account JSON, private keys, or real credentials. Important compatibility note: Google's current `google-github-actions/auth` documentation warns that its Workload Identity Federation flow is not supported by the Firebase Admin SDK. Do not switch this NGAF adapter to OIDC/WIF as a drop-in change unless Firebase Admin officially supports the credential type used by the workflow. For this GitHub Actions setup, keep the service-account key in a protected GitHub Actions secret, never print or paste it into chat, rotate it periodically, and grant only the minimum Firestore permissions needed. If NGAF later runs inside a supported Google Cloud runtime, revisit Application Default Credentials there.

## 3. Enable persistence
In `ngaf.config.json`, set:
```json
{
  "persistence": {
    "firestore": {
      "enabled": true,
      "collection": "ngaf_job_runs"
    }
  }
}
```

When enabled, NGAF writes a record for each job attempt outcome, including project ID, job ID, status, timestamps, duration, and error message when present. Do not put customer secrets or sensitive personal data in job metadata or logs.

## 4. Run and verify
Install dependencies with `npm install`, then run `npm test` and `npm run check`. Trigger **Actions → NGAF Automation → Run workflow** and inspect Firestore for the `ngaf_job_runs` collection.

## Security and cost
Firestore usage may incur charges depending on plan, region, reads/writes, and retention. Configure budget alerts and a retention policy appropriate to your workload. Do not use this run-history collection as a store for application customer records.
