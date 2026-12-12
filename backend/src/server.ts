import { app } from './app';
import { appConfig } from './config/app.config';
import { checkDatabaseConnection, disconnectDatabase } from './config/database';

function startServer(): void {
  const server = app.listen(appConfig.port, () => {
    console.info(
      `[UniSync Backend] Server running on http://localhost:${appConfig.port}${appConfig.apiPrefix}/health (${appConfig.nodeEnv})`,
    );

    void checkDatabaseConnection().then((dbConnected) => {
      if (dbConnected) {
        console.info('[UniSync Backend] PostgreSQL connection verified.');
      } else {
        console.warn(
          '[UniSync Backend] PostgreSQL is not reachable yet. Start Docker Compose (`npm run db:up`) and verify DATABASE_URL.',
        );
      }
    });
  });

  const gracefulShutdown = async (signal: string) => {
    console.info(`[UniSync Backend] Received ${signal}. Shutting down gracefully...`);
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
