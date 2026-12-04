# NGAF Architecture

```text
GitHub Actions (manual / cron)
            |
            v
        src/cli.js
            |
            v
       src/runner.js ---- reads ---- ngaf.config.json
            |                           |
            |                           +---- job registry / retry / persistence flags
            +---- loads enabled job modules
            +---- structured logs / failure status
            |
            v
       Optional Firestore run-history adapter
            |
            v
       Cloud Firestore (one document per job outcome)
```

Each job module exports `async function run(context)`. Context contains project metadata, defaults, job metadata, dry-run state, and a logger.

Firestore persistence is opt-in. The adapter is loaded only when enabled and requires server-side Firebase Admin credentials. Unit tests use a fake Firestore client and do not contact Firebase.

Principles: configuration over hardcoded project logic; small independent jobs; environment-based secrets; explicit failure status; cron is not real-time; database writes from jobs should be idempotent before retries are enabled.
