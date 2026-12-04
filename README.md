# NGAF — Narayan GitHub Automation Framework

**Version:** 0.2.0

NGAF is a reusable, configuration-driven Node.js framework for running project automation jobs through GitHub Actions.

## Included
- Multi-project identity and job configuration
- Enable/disable jobs and run one job or all enabled jobs
- Manual GitHub Actions execution and an example 30-minute schedule
- Structured JSON logs and non-zero exit on failed jobs
- Dry-run mode
- Configurable per-project and per-job retries with exponential backoff and jitter
- Automated unit tests for retry behavior

## Requirements
- Node.js 20+
- GitHub repository with Actions enabled

## Local use
```bash
npm run check
npm test
npm run run
npm run run -- health-check
npm run run -- --dry-run
```

## Configure retries
Set defaults in `ngaf.config.json`, then override per job if needed:
```json
{ "defaults": { "retry": { "maxAttempts": 3, "baseDelayMs": 1000, "maxDelayMs": 10000 } },
  "jobs": [{ "id": "my-job", "retry": { "maxAttempts": 5 } }] }
```
Retries are for transient failures. Jobs that perform writes should be idempotent (safe to repeat) before enabling retries.

## Add a job
Create a module under `src/jobs/` and export `async function run(context)`. Register it in `ngaf.config.json`. Read credentials from environment variables; never hardcode secrets.

## GitHub Actions
The workflow at `.github/workflows/ngaf.yml` supports manual runs and an example 30-minute schedule. Cron is interpreted in UTC. Scheduled runs can be delayed and are not an instant market-change detector.

## Current limitations
No Firebase/PostgreSQL adapter, visual dashboard, persistent job history, webhook receiver, or always-on event worker yet. These require project-specific requirements and credentials.

## Security
Never commit `.env`, API keys, service-account files, private keys, passwords, or customer data. Store credentials in GitHub Secrets. Review and pin third-party Actions to full commit SHAs before high-assurance production use.
