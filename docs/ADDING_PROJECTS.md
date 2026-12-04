# Adding another project

1. Copy this template into a new repository or create a project-specific configuration.
2. Set `project.id`, `project.name`, and `project.description`.
3. Add that project's job modules under `src/jobs/`.
4. Register the jobs in `ngaf.config.json`.
5. Add only the required credentials as GitHub Actions secrets.
6. Review the workflow schedule and permissions.
7. Test locally, then use `workflow_dispatch`, inspect logs, and only then rely on scheduled runs.

Keep credentials and customer data separate between projects.
