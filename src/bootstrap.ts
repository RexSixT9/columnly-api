import app from '@/application';
import config from '@/config';
import { connectToDatabase, disconnectFromDatabase } from '@/lib/mongoose';
import { logger } from '@/lib/winston';

// Start the server
(async () => {
  try {
    await connectToDatabase();
    app.listen(config.port, () => {
      logger.info(`Server is running on port ${config.port}`);
    });
  } catch (err) {
    logger.error('Error starting server:', err);
    if (config.nodeEnv === 'production') {
      process.exit(1);
    }
  }
})();

const handleServerShutdown = async () => {
  try {
    await disconnectFromDatabase();
    logger.info('Shutting down server gracefully...');
    process.exit(0);
  } catch (err) {
    logger.error('Error occurred while shutting down server:', err);
  }
};

process.on('SIGINT', handleServerShutdown); // Handle Ctrl+C signal for graceful shutdown
process.on('SIGTERM', handleServerShutdown); // Handle termination signal for graceful shutdown
