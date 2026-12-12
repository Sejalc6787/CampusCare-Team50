import { app } from './app';
import { appConfig } from './config/app.config';
import { checkDatabaseConnection, disconnectDatabase } from './config/database';
import { runOverdueReminders } from './jobs/overdue-reminders.job';

function startServer(): void {
  if (appConfig.nodeEnv !== 'test') {
    const overdueTimer = setInterval(() => { void runOverdueReminders().catch((error: unknown) => console.error('[CampusCare Backend] Overdue reminder job failed.', error)); }, 15 * 60 * 1000);
    overdueTimer.unref();
  }
  const server = app.listen(appConfig.port, () => {
    console.info(
      `[CampusCare Backend] Server running on http://localhost:${appConfig.port}${appConfig.apiPrefix}/health (${appConfig.nodeEnv})`,
    );

    void checkDatabaseConnection().then((dbConnected) => {
      if (dbConnected) {
        console.info('[CampusCare Backend] PostgreSQL connection verified.');
      } else {
        console.warn(
          '[CampusCare Backend] PostgreSQL is not reachable yet. Start Docker Compose (`npm run db:up`) and verify DATABASE_URL.',
        );
      }
    });
  });

  const gracefulShutdown = async (signal: string) => {
    console.info(`[CampusCare Backend] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void gracefulShutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void gracefulShutdown('SIGTERM');
  });
}

startServer();
