# NGAF Production Audit Checklist

**Project:** Narayan GitHub Automation Framework (NGAF)  
**Repository:** https://github.com/drnarayanbamania-del/Narayan-Github_Autoation_framework  
**Audit baseline:** 2026-12-04  
**Document status:** Working checklist — production approval is pending

> A successful GitHub Actions run proves that the tested workflow completed. It does not, by itself, prove that the entire framework is production-ready. Mark an item complete only after evidence has been reviewed.

## Current verified baseline

- [x] GitHub Actions NGAF Automation run completed successfully (run ID: 47395222126).
- [x] The `health-check` job completed successfully in that run.
- [x] Workflow logs reported: `Job run saved to Firestore`.
- [x] Firestore persistence was enabled for collection `ngaf_job_runs`.
- [ ] Verify the corresponding document directly in Firebase Console.
- [ ] Complete the production hardening items below.

## P0 — Required before production

### Security and credentials
- [ ] Review Firebase service-account IAM permissions; grant only the minimum required.
- [ ] Replace long-lived service-account JSON keys with GitHub OIDC / Workload Identity Federation where supported.
- [ ] Enable GitHub secret scanning and push protection.
- [ ] Confirm no credentials, tokens, private keys, or customer data are committed.
- [ ] Review logs and error output for secret or personal-data leakage.
- [ ] Set minimum explicit permissions for every GitHub Actions workflow.
- [ ] Pin third-party GitHub Actions to reviewed full commit SHAs.

### Dependencies and build reproducibility
- [x] Generate and commit `package-lock.json` (lockfile SHA: `2180792fc2d0cd62d96619d6c5a299c7e3151608`).
- [x] Replace `npm install` with `npm ci` in CI and automation workflows; both workflows passed on 2026-12-04.
- [x] Add `npm audit --audit-level=high` to CI. Scan found 8 moderate vulnerabilities; remediation remains open.
- [ ] Review and update dependencies deliberately; avoid unreviewed major upgrades.

### Configuration and runtime safety
- [x] Add runtime validation for `ngaf.config.json` and fail early on invalid configuration (schema-style validation; formal JSON Schema remains a future improvement).
- [x] Add unit tests for duplicate job IDs, unsafe module paths, and invalid retry limits.\n- [ ] Add tests for unknown job IDs, disabled jobs, and missing job modules.
- [ ] Add tests for runner and CLI success/failure exit codes.
- [x] Retry only classified transient errors; permanent permission and not-found errors are not retried.
- [ ] Require idempotent behavior for jobs that may be retried.
- [ ] Test dry-run behavior and ensure it cannot perform external writes.
- [ ] Define and test behavior for partial failures and `stopOnError`.

### Firestore verification and resilience
- [x] Firestore run-history write succeeded in GitHub Actions logs.
- [ ] Confirm the expected run document exists in Firebase Console under `ngaf_job_runs`.
- [ ] Confirm the database is in the intended Firebase project and region.
- [ ] Verify least-privilege Firestore IAM access.
- [ ] Test Firestore unavailable, permission denied, and timeout scenarios.
- [ ] Define retention / TTL policy for run-history documents.
- [ ] Define backup and restore expectations appropriate to the data.
- [ ] Test concurrent runs and duplicate/retried job behavior.


## Security audit findings — 2026-12-04

1. **Dependency advisory (open):** `npm audit` reported 8 moderate vulnerabilities. The report identifies `uuid <11.1.1` via `gaxios`, `google-gax`, `@google-cloud/firestore` and `firebase-admin`. npm's suggested `npm audit fix --force` would downgrade `firebase-admin` to `10.3.0`, so it was not applied. CI currently gates at high severity; moderate findings remain a remediation item.
2. **Dry-run external-write risk (open):** `src/runner.js` skips the job body when `dryRun` is true, but still initializes Firestore and records a run. Dry-run is therefore not fully side-effect-free.
3. **Long-lived credential risk (open):** the automation workflow consumes `FIREBASE_SERVICE_ACCOUNT_JSON`. Repository source cannot establish the service account's actual IAM role scope or whether the key is rotated. Prefer GitHub OIDC / Workload Identity Federation and least-privilege IAM.
4. **Action supply-chain risk (open):** workflows reference `actions/checkout@v4` and `actions/setup-node@v4` by mutable major-version tags rather than reviewed full commit SHAs.
5. **Repository settings not verified:** secret scanning, push protection, branch protection, required reviews, Firebase IAM, budget alerts, and Firestore retention cannot be confirmed from the inspected source files alone.

## P1 — Production hardening

### GitHub Actions and release process
- [ ] Verify scheduled execution independently from manual dispatch.
- [ ] Review workflow timeout, concurrency, and cancellation behavior.
- [ ] Enable main-branch protection and require CI checks for pull requests.
- [ ] Separate development/staging and production credentials/configuration.
- [ ] Define semantic versioning and a tagged release process.
- [ ] Document deployment, rollback, and recovery procedures.

### Monitoring and operations
- [ ] Add alerts for failed runs and repeated job failures.
- [ ] Add notification routing (for example, email or Telegram) with secret-safe messages.
- [ ] Track job duration, failure rate, and last successful execution.
- [ ] Configure Firebase / Google Cloud budget alerts and review Firestore usage.
- [ ] Define an incident response and escalation process.
- [ ] Test recovery after an interrupted or partially completed execution.

### Testing
- [ ] Add tests for Firestore initialization from environment variables without using real production credentials.
- [ ] Add runner integration tests covering success, failure, persistence failure, and dry-run.
- [x] Add unit tests for retry backoff and transient/permanent error classification.
- [x] Add a CI security/dependency scan (npm audit; 8 moderate findings remain).
- [ ] Record test results and link them to the release candidate.

## P2 — Future improvements

- [ ] Build an NGAF run-history dashboard.
- [ ] Add multi-project configuration management and environment isolation.
- [ ] Add run-history analytics and filtering.
- [ ] Add controlled retry/recovery operations.
- [ ] Add operational health reporting and scheduled audit summaries.

## Production approval gate

Do not mark NGAF production-approved until:

- [ ] All P0 items are complete and evidence is recorded.
- [ ] CI, tests, and security checks pass on the release candidate.
- [ ] Firestore data is verified directly in the Firebase Console.
- [ ] Failure, retry, and recovery scenarios have been tested.
- [ ] Backup/retention, monitoring, and rollback procedures are documented.
- [ ] A versioned release candidate has been reviewed.

## Audit evidence log

| Date | Check | Evidence / link | Result | Reviewer |
|---|---|---|---|---|
| 2026-12-04 | NGAF Automation run | https://github.com/drnarayanbamania-del/Narayan-Github_Autoation_framework/actions/runs/47395222126 | Passed | — |
| 2026-12-04 | Firestore run-history write | Workflow log: `Job run saved to Firestore` | Passed in workflow; console document verification pending | — |\n| 2026-12-04 | Config validation and retry hardening | CI run https://github.com/drnarayanbamania-del/Narayan-Github_Autoation_framework/actions/runs/47396561557 | Passed; 11 tests, 0 failures | — |

**Important:** This checklist is a record of checks to perform, not a certification. Update each checkbox only after verifying the relevant evidence.
