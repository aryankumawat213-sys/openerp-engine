import app from './app.js';
import { env } from './config/env.js';
import { db } from './prisma/db.js';

const server = app.listen(env.PORT, () => {
  console.log(`OpenERP Engine API running on port ${env.PORT}`);
  console.log(`Environment: ${env.NODE_ENV}`);
});

let isShuttingDown = false;

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`Received ${signal}. Shutting down gracefully...`);

  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });

  try {
    await db.close();
  } catch (error) {
    console.error('Error closing database connection:', error);
    exitCode = 1;
  }

  process.exit(exitCode);
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
  void shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  void shutdown('uncaughtException', 1);
});

export default server;
