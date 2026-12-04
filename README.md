# NGAF — Narayan GitHub Automation Framework

**Version:** 0.3.0

NGAF is a reusable, configuration-driven Node.js framework for running project automation jobs through GitHub Actions.

## Features
- Multi-project identity and job configuration
- Manual and scheduled GitHub Actions execution
- Structured JSON logs, dry-run mode, and explicit failure status
- Configurable retries with exponential backoff and jitter
- Automated unit tests and CI checks
- Optional Cloud Firestore job-run history (disabled by default)

## Requirements
- Node.js 20+
- GitHub repository with Actions enabled
- Firebase project with Cloud Firestore enabled only if persistence is turned on

## Local use
```bash
npm install
npm run check
npm test
npm run run
npm run run -- health-check
npm run run -- --dry-run
```

## Enable Firebase / Firestore run history
1. Follow [Firebase setup](docs/FIREBASE_SETUP.md).
2. Add `FIREBASE_PROJECT_ID` and `FIREBASE_SERVICE_ACCOUNT_JSON` as local environment variables or GitHub Actions secrets. Never commit credentials.
3. Set `persistence.firestore.enabled` to `true` in `ngaf.config.json`.
4. Run the workflow and inspect the configured Firestore collection.

Persistence is opt-in; without credentials and the config flag, NGAF does not connect to Firebase. Firestore usage may incur charges. The adapter stores job execution metadata only, not application customer records.

## Add a job
Create a module under `src/jobs/` exporting `async function run(context)`, then register it in `ngaf.config.json`. Read credentials from environment variables.

## Limitations
This release adds Firestore run history, not a live dashboard, webhook receiver, or real-time event worker. GitHub cron can be delayed. Jobs that write data must be idempotent before retries are enabled.

## Security
Never commit `.env`, service-account JSON, private keys, passwords, or customer data. Prefer workload identity federation / short-lived credentials where supported, and grant least-privilege access.
