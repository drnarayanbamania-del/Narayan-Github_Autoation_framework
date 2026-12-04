import { runJobs } from "./runner.js";

const args = process.argv.slice(2);
const jobId = args.find((arg) => !arg.startsWith("--"));
const dryRun = args.includes("--dry-run");

try {
  await runJobs({ jobId, dryRun });
} catch (error) {
  console.error(`[NGAF] Fatal error: ${error.message}`);
  process.exitCode = 1;
}
