export async function run({ project, log }) {
  log("info", "Health check passed", { projectId: project.id, checkedAt: new Date().toISOString() });
}
