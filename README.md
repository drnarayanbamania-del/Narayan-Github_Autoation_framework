# NGAF — Narayan GitHub Automation Framework

**Version:** 0.1.0 (starter MVP)

NGAF is a reusable, configuration-driven Node.js framework for running project automation jobs through GitHub Actions.

## Included
- Multi-project identity/configuration in `ngaf.config.json`
- Job registry with enable/disable controls
- Run one job or all enabled jobs
- Manual GitHub Actions execution and an example 30-minute schedule
- Structured JSON logs, failure reporting, and dry-run mode
- Example health-check job

## Requirements
- Node.js 20+
- GitHub repository with Actions enabled

## Local use
```bash
npm run check
npm run run
npm run run -- health-check
npm run run -- --dry-run
```

## Add a job
Create a module under `src/jobs/` and export `async function run(context)`. Register it in `ngaf.config.json`. Read credentials from environment variables; never hardcode secrets.

## Configure GitHub Actions
1. Add required credentials under **Settings → Secrets and variables → Actions**.
2. Review `.github/workflows/ngaf.yml`; its cron expression is UTC.
3. Use **Actions → NGAF Automation → Run workflow** to test manually.
4. Inspect logs before relying on scheduled runs.

## Limitations
This starter does not yet include database adapters, a dashboard, persistent job history, retries/backoff, a webhook receiver, or continuous event processing. GitHub scheduled jobs can be delayed and are not an instant market-change detector.

## Security
Never commit `.env`, API keys, service-account files, private keys, passwords, or customer data. Store credentials in GitHub Secrets. Review third-party Action versions and pin to full commit SHAs before high-assurance production use.

Choose and add an open-source license before inviting external reuse.