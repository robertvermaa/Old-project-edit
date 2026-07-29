import app from "./app";
import { logger } from "./lib/logger";
import { seedAdminUser } from "./lib/seed";
import { recoverOrphanedJobs, startWorkerLoop } from "./lib/worker";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, async (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  try {
    await seedAdminUser();
    await recoverOrphanedJobs();
    startWorkerLoop();
    logger.info("Worker loop started");
  } catch (initErr) {
    logger.error({ err: initErr }, "Startup initialization error");
  }
});
