# NGAF Production Audit Checklist

**Project:** Narayan GitHub Automation Framework (NGAF)  
**Repository:** https://github.com/drnarayanbamania-del/Narayan-Github_Autoation_framework  
**Audit baseline:** 2026-12-04  
**Document status:** Working checklist — dependency remediation merged; production approval is still pending

> A successful GitHub Actions run proves that the tested workflow completed. It does not, by itself, prove that the entire framework is production-ready. Mark an item complete only after evidence has been reviewed.

## Current verified baseline

- [x] GitHub Actions NGAF Automation run completed successfully (run ID: 47395222126).
- [x] The `health-check` job completed successfully in that run.
- [x] Workflow logs reported: `Job run saved to Firestore`.
- [x] Firestore persistence was enabled for collection `ngaf_job_runs`.
- [x] Verify the corresponding document directly in Firebase Console; `ngaf_job_runs` contains a `health-check` document with `status: success`, `dryRun: false`, and `error: null` (screenshot reviewed 2026-12-05).
- [ ] Complete the remaining production hardening items below.

## P0 — Required before production

### Security and credentials
- [ ] Review Firebase service-account IAM permissions; grant only the minimum required.
- [ ] Reduce long-lived service-account key risk. Do not migrate this Firebase Admin SDK workflow to GitHub OIDC / Workload Identity Federation as a drop-in replacement: the current Firebase setup guide records that this flow is unsupported for this SDK. Revisit only after a supported credentialless route is verified.
- [ ] Enable GitHub secret scanning and push protection.
- [ ] Confirm no credentials, tokens, private keys, or customer data are committed.
- [x] Redact configured secret values, bearer tokens, and private-key blocks from job and Firestore error messages; continue reviewing job-authored log output.
- [x] Set explicit minimum permissions in CI and NGAF automation workflows (`contents: read`); repository default Actions token permission also reviewed as read-only on 2026-12-05. Review each new workflow when added.
- [x] Pin the used GitHub Actions to reviewed full commit SHAs (checkout and setup-node); verify again when changing action versions.

### Dependencies and build reproducibility
- [x] Generate and commit `package-lock.json` (lockfile SHA: `2180792fc2d0cd62d96619d6c5a299c7e3151608`).
- [x] Replace `npm install` with `npm ci` in CI and automation workflows; both workflows passed on 2026-12-04.
- [x] CI now enforces `npm audit --audit-level=moderate`; verified successful in run `47483394029` after Firebase Admin `14.5.1` upgrade.
- [x] Review and update Firebase Admin deliberately via PR #1; merged version `14.5.1`, Node.js `>=22`. Strict `npm audit --audit-level=moderate`, syntax checks, and tests passed in the upgrade workflow.

### Configuration and runtime safety
- [x] Add runtime validation for `ngaf.config.json` and fail early on invalid configuration (schema-style validation; formal JSON Schema remains a future improvement).
- [x] Add unit tests for duplicate job IDs, unsafe module paths, and invalid retry limits.\n- [ ] Add tests for unknown job IDs, disabled jobs, and missing job modules.
- [ ] Add tests for runner and CLI success/failure exit codes.
- [x] Retry only classified transient errors; permanent permission and not-found errors are not retried.
- [ ] Require idempotent behavior for jobs that may be retried.
- [x] Add a regression test proving dry-run neither executes jobs nor initializes/writes Firestore.
- [ ] Define and test behavior for partial failures and `stopOnError`.

### Firestore verification and resilience
- [x] Firestore run-history write succeeded in GitHub Actions logs.
- [x] Confirm the expected run document exists in Firebase Console under `ngaf_job_runs` (screenshot reviewed 2026-12-05).
- [x] Confirm the database is in project `fir-integration-github` and region `asia-south1` (Firebase Console screenshot reviewed 2026-12-05).
- [ ] Verify least-privilege Firestore IAM access.
- [ ] Test Firestore unavailable, permission denied, and timeout scenarios.
- [ ] Define retention / TTL policy for run-history documents.
- [ ] Define backup and restore expectations appropriate to the data.
- [ ] Test concurrent runs and duplicate/retried job behavior.


## Security audit findings — 2026-12-04

1. **Dependency advisory (remediated in merged upgrade; verify ongoing):** Firebase Admin was upgraded to `14.5.1` with Node.js `>=22` in PR #1. The upgrade workflow's strict `npm audit --audit-level=moderate`, syntax checks, and tests passed before PR creation. PR #1 CI also passed; post-merge CI and NGAF Automation both passed. Continue monitoring future audit results.
2. **Dry-run external-write risk (fixed):** `src/runner.js` now skips Firestore initialization and persistence during dry-run. A regression test verifies the behavior.
3. **Long-lived credential risk (open):** the automation workflow consumes `FIREBASE_SERVICE_ACCOUNT_JSON`. Repository source cannot establish the service account's actual IAM role scope or whether the key is rotated. Do not treat GitHub OIDC / Workload Identity Federation as a drop-in replacement for this Firebase Admin SDK workflow; the current setup guide records this compatibility limitation. Keep the key protected and isolated while evaluating a supported credentialless runtime or a least-privilege key-based design.
4. **Action supply-chain risk (fixed for current actions):** CI and automation workflows pin checkout and setup-node to reviewed full commit SHAs; review pins when intentionally upgrading.
5. **Repository settings not verified:** secret scanning, push protection, branch protection, required reviews, Firebase IAM, budget alerts, and Firestore retention cannot be confirmed from the inspected source files alone.\n6. **Error-data exposure (mitigated):** runner errors are redacted before console logging and Firestore persistence. Job modules can still emit their own logs; those require review.

## P1 — Production hardening

### GitHub Actions and release process
- [ ] Verify scheduled execution independently from manual dispatch.
- [ ] Review workflow timeout, concurrency, and cancellation behavior.
- [x] Configure main-branch classic protection: PR required; `validate-and-test` required; branch must be up to date; conversation resolution required; force pushes and deletions disallowed (rule observed in GitHub Settings on 2026-12-05).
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
- [ ] Add runner integration tests covering success, failure, persistence failure, and dry-run (dry-run regression is now covered; remaining scenarios are open).
- [x] Add unit tests for retry backoff and transient/permanent error classification.
- [x] Add a CI security/dependency scan enforcing moderate severity; latest main CI run `47483394029` passed.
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


## Remediation progress — 2026-12-04

- [x] Dry-run no longer initializes Firestore or writes run records; regression test added.
- [x] Secret redaction added before runner error messages are logged or persisted.
- [x] GitHub Actions checkout and setup-node references pinned to verified immutable SHAs.
- [x] Resolve the moderate UUID advisory remediation by upgrading Firebase Admin to `14.5.1` and regenerating the lockfile in PR #1. The strict moderate-level audit and tests passed in the upgrade workflow; PR #1 CI passed before merge.
- [ ] Firebase Workload Identity Federation is not currently an assumed drop-in replacement for this Firebase Admin SDK workflow: Google's auth action documentation explicitly warns that this flow is not supported by Firebase Admin SDK. Keep the existing key isolated and least-privileged until a supported credentialless route is verified; rotate the key if exposure is suspected.


## Verification update — 2026-12-05

- [x] Direct Firebase Console verification completed: collection `ngaf_job_runs` contains a `health-check` run document with `status: success`, `dryRun: false`, and `error: null`.
- [x] Confirmed Firestore project `fir-integration-github` and database region `asia-south1` from the Console screenshot.
- [x] Firebase Admin security-upgrade PR #1 merged on 2026-12-05 (merge commit `8cf18a068ae5e9a77e1c0ac1664f4e4278301639`). Main now specifies `firebase-admin: ^14.5.1` and Node.js `>=22`.
- [x] Strict `npm audit --audit-level=moderate`, syntax checks, and tests passed in upgrade workflow run `47482975965` before its PR-creation step; PR CI run `47483174467` passed.
- [x] Post-merge NGAF CI run `47483264700` and NGAF Automation run `47483264703` both completed successfully on the merge commit.
- [ ] Confirm the post-merge `npm audit --audit-level=moderate` result on `main` directly; current regular CI gates at high severity, so this separate check remains a follow-up.


## Dependency remediation and merge verification — 2026-12-05

- [x] PR #1 merged: https://github.com/drnarayanbamania-del/Narayan-Github_Autoation_framework/pull/1
- [x] Merge commit: `8cf18a068ae5e9a77e1c0ac1664f4e4278301639`.
- [x] Main dependency verified: `firebase-admin: ^14.5.1`; Node.js engine: `>=22`.
- [x] Upgrade workflow passed strict `npm audit --audit-level=moderate`, syntax checks, and tests before PR creation.
- [x] PR CI passed (run `47483174467`).
- [x] Post-merge NGAF CI passed (run `47483264700`).
- [x] Post-merge NGAF Automation passed (run `47483264703`).
- [ ] Run/verify strict moderate-level npm audit on the merged `main` commit as a separate final check.


## Strict CI security gate verification — 2026-12-05

- [x] Changed `.github/workflows/ci.yml` from `npm audit --audit-level=high` to `npm audit --audit-level=moderate`.
- [x] Verified the complete CI job passed on main commit `b6f6b6049863858cff466d07a1efea83839073dd` (run `47483394029`): dependency install, moderate-level audit, syntax checks, unit tests, and isolated health-check smoke test all passed.
- [ ] Repository security settings (secret scanning, push protection, Actions permissions, branch protection/rulesets) still require independent verification in GitHub Settings; API read access to these settings was unavailable during this audit.
- [ ] Firebase service-account IAM permissions, key rotation, Firestore retention/backup, and failure recovery remain open operational checks.


## Repository and credential review — 2026-12-05

- [x] GitHub Actions repository default workflow permissions reviewed in Settings screenshot: "Read repository contents and packages permissions" selected; Actions pull-request creation/approval permission remains disabled.
- [x] Workflow approval policy reviewed: require approval for first-time contributors selected.
- [x] GitHub main branch classic protection rule observed at `/settings/branch_protection_rules/87418738`: pull requests required; approvals not required; required status check `validate-and-test`; branches must be up to date; conversation resolution required; force pushes and deletions not allowed. Rule page showed an existing rule in edit mode after creation.
- [x] User reported GitHub Push protection is ON; screenshot of the actual toggle was not retained in the audit evidence, so re-confirm before production approval.
- [ ] Confirm GitHub Secret Scanning is ON (not yet evidenced).
- [x] Identified Firebase service account: `firebase-adminsdk-fbsvc@fir-integration-github.iam.gserviceaccount.com` (project `fir-integration-github`); account shown enabled.
- [ ] Confirm whether GitHub secret `FIREBASE_SERVICE_ACCOUNT_JSON` uses this exact service-account identity; secret values must never be exposed.
- [ ] Review the service account's Permissions tab and effective IAM role bindings before changing any roles.
- [ ] Review the active user-managed key's usage and rotation plan. Console screenshot showed one active key created 2026-12-04 with expiration 9999-12-31; do not delete until replacement credential is tested.
- [ ] Validate whether GitHub OIDC / Workload Identity Federation is supported for this Firebase Admin SDK design before migrating away from the JSON key.
- [ ] Confirm Firestore retention/TTL, backup, and restore policy.

**Caution:** The active key's presence and long expiration are verified from the Console screenshot, but key exposure or compromise is not established. No key or IAM role was changed during this review.


### Project IAM role inventory — 2026-12-05

- [x] Project IAM page inspected. The grouped role view shows one principal each under:
  - `Firebase Admin SDK Administrator Service Agent`
  - `Owner (Legacy)`
  - `Service Account Token Creator`
- [ ] Expand each role binding and verify the exact principal email before any IAM change. The screenshot did not expose the principal identities, so it does not prove that the Firebase service account itself has the Owner role.
- [ ] Do not remove `Owner (Legacy)`, `Service Account Token Creator`, or the Firebase Admin SDK service-agent role until the exact principal and dependency are established.
- [ ] Verify whether the `Owner (Legacy)` principal is the human project owner or a workload identity.
- [ ] Review service-account impersonation bindings separately from project-level role grants.

**Audit conclusion:** Role names and principal counts are visible, but exact principal-to-role mappings remain unverified. No IAM changes were made.


## Repository-side verification — 2026-12-05 (follow-up)

- [x] Repository metadata confirms the linked GitHub integration has admin/push access to this repository; repository is public and default branch is `main`.
- [x] Latest NGAF CI after audit updates passed: run `47488257571` on commit `6c2ec65e864698c2f2e26eae7250885b03ce193f`. Dependency install, moderate-level `npm audit`, syntax checks, tests, isolated smoke test all succeeded.
- [x] Prior CI after branch-protection documentation passed: run `47487601353`.
- [x] Inspected current NGAF workflow source: it exposes only `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_JSON`, and collection variable to runner; workflow token has `contents: read`; checkout credentials are not persisted.
- [x] Inspected Firestore adapter: run-history adapter only calls document `.set()` in configured collection `ngaf_job_runs`; it does not issue collection reads/deletes.
- [ ] GitHub connector does not expose Secrets API values/listing or repository Settings security/Actions permission endpoints; secret presence and Secret Scanning status cannot be independently asserted from this integration.
- [ ] GitHub connector cannot read branch protection endpoint with current installation permissions, even though user-provided Settings screenshots showed the configured rule.
- [ ] Google Cloud IAM and service-account key write operations were not available in this session. No Firebase IAM roles or keys were modified.
- [ ] Exact principal names behind the grouped project role rows remain unknown; the screenshot only showed role groups and one principal count per group.
- [ ] One active service-account key with expiry `9999-12-31` is evidenced by user screenshot. Its usage and GitHub secret identity match remain unknown.

**Current outcome:** Repository CI is green. Credential/IAM work remains intentionally non-destructive until the exact principal bindings and credential dependencies are verified.


## Runner regression coverage — 2026-12-05

- [x] Added tests for unknown job IDs (fails before Firestore initialization), disabled-job selection, missing job modules, continuation after a job failure when `stopOnError=false`, and Firebase service-account field redaction.
- [x] Verified latest main CI run `47488656728` on commit `742c96999e86b5fe5385b7f1ae4590f43c16fa41`: `npm audit --audit-level=moderate` reported 0 vulnerabilities; all 17 unit tests passed; syntax checks and isolated smoke test passed.
- [ ] Add subprocess tests for CLI exit codes and tests for `stopOnError=true`, Firestore permission-denied/timeout, and concurrent/retried job idempotency.


## Firestore persistence retry hardening — 2026-12-05

- [x] Firestore run-history writes now retry classified transient failures up to 3 attempts.
- [x] Each persistence retry reuses one generated document ID so a timeout after a successful server-side write does not create a new document on retry.
- [x] Permanent permission errors are not retried.
- [x] Regression tests cover transient retry with stable ID and permanent permission failure without retry.
- [x] CLI exit-code tests, `stopOnError=true`, Firestore stable-ID/concurrency tests, and runner failure-path tests are included.
- [x] CI run `47488976638` passed on commit `694f41265e361b92043b7c96feea5787b97bc652`: 25 tests passed, 0 failed; npm audit reported 0 vulnerabilities; syntax checks and isolated smoke test passed.
- [ ] Add actual Firestore emulator/integration tests for timeout and permission-denied behavior without production credentials.
- [ ] Define backup, retention/TTL, alerting and operational recovery policy; these require Firebase/Google Cloud console configuration and evidence.

## Security follow-up — 2026-12-05

### NGAF runtime source pinning
- [x] Reusable workflow accepts an explicit `source_ref` input and checks out that exact ref.
- [x] Standalone push, schedule, and manual-dispatch runs fall back to the triggering commit SHA (`github.sha`), rather than checking out moving `main`.
- [x] Build Hub callers pass the exact NGAF commit SHA (`48f3e2454ed043d51463f8959d07cccaa8afd1d1`) in both the reusable-workflow `uses: ...@<sha>` reference and `source_ref` input; Build Hub PR #19 merged at `2486013c2325715e8980a16d893340147a40d534`.
- [ ] Verify a Build Hub-triggered orchestration run reports/checks out the expected NGAF SHA and that standalone triggers still run the triggering commit. The post-merge Build Hub push run observed so far was Build Config Tests only; it does not satisfy this integration check.

### Firebase IAM review — source-level findings
- [x] Workflow declares `permissions: contents: read`; checkout disables persisted credentials.
- [x] Workflow passes only the project ID, service-account JSON secret, and collection variable to the NGAF process.
- [x] Firestore adapter performs a document `set()` in the configured collection; no collection listing, reads, or deletes are implemented by this adapter.
- [ ] Actual service-account IAM bindings and the exact principal behind each project-level role remain unverified. Source inspection cannot prove effective Google Cloud permissions.
- [ ] In Google Cloud Console, inspect the exact service-account principal's direct and inherited project/database roles before changing anything. Prefer a dedicated service account and a narrowly scoped custom role for only the Firestore document operations this adapter needs; do not remove broad roles until principal identity and dependencies are confirmed.
- [ ] Confirm the GitHub Actions secret uses the intended service-account identity without displaying or copying the secret value.
- [ ] Review key age, rotation, and usage. Do not delete the existing key until a replacement credential path has been tested.
- [ ] No Firebase IAM role, key, or GitHub secret was changed as part of this source-only review.


## Follow-up execution notes — 2026-12-05

- The Build Hub source-pinning caller update is merged (PR #19, merge commit `2486013c2325715e8980a16d893340147a40d534`). Do not repeat the caller edit.
- A Build Hub-triggered NGAF orchestration run has not yet been evidenced after that merge. The successful Build Config Tests run is not an NGAF caller integration test.
- The Google Cloud Console Policy Analyzer page is available, including the query entry for the service account and the activity-query templates for service-account and service-account-key last-used checks. The browser integration in this session is read-only, so no query was submitted and no IAM changes were made.
- Before any IAM/key mutation, record: exact principal for each role, effective permissions on the Firestore database, GitHub secret identity match (without revealing its value), and last-used timestamp for each active key. Keep existing roles and keys unchanged until those facts and a tested replacement path are established.
- Firebase Admin SDK WIF/OIDC compatibility is explicitly marked as unsupported in `docs/FIREBASE_SETUP.md` for the current workflow. This is a documented constraint, not an uncompleted migration task.
