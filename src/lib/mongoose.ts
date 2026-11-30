import mongoose from 'mongoose';

import config from '@/config';
import { logger } from '@/lib/winston';

import type { ConnectOptions } from 'mongoose';

const clientOptions: ConnectOptions = {
  dbName: 'blog-db',
  appName: 'Blog API',
  serverApi: {
    version: '1',
    strict: true,
    deprecationErrors: true,
  },
};

// Serverless hosts (e.g. Vercel) call this on every request and may run several
// requests concurrently on the same instance. Keep a single in-flight connect
// promise so we never open duplicate connections, and skip the work entirely
// once Mongoose is already connected.
let connectPromise: Promise<void> | null = null;

export const connectToDatabase = async (): Promise<void> => {
  if (!config.MONGO_URI) {
    throw new Error('MONGO_URI is not set');
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = mongoose
    .connect(config.MONGO_URI, clientOptions)
    .then(() => {
      logger.info('Connected to MongoDB successfully');
    })
    .catch((err) => {
      if (err instanceof Error) {
        throw err;
      }
      throw new Error('Unknown error connecting to MongoDB');
    })
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
};

export const disconnectFromDatabase = async (): Promise<void> => {
  try {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB successfully');
  } catch (err) {
    if (err instanceof Error) {
      throw new Error(`Error disconnecting from MongoDB: ${err.message}`);
    }
    logger.error('Error disconnecting from MongoDB:', err);
  }
};
