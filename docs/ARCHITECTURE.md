# NGAF Architecture

```text
GitHub Actions (manual / cron)
            |
            v
        src/cli.js
            |
            v
       src/runner.js ---- reads ---- ngaf.config.json
            |
            +---- loads enabled job modules
            +---- structured logs / failure status
                         |
                         v
                 Project APIs / DBs
                 (add per project)
```

Each job module exports `async function run(context)`. Context contains project metadata, defaults, job metadata, dry-run state, and a logger.

Principles: configuration over hardcoded project logic; small independent jobs; environment-based secrets; explicit failure status; cron is not real-time.
