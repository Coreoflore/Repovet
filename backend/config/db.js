import dns from 'node:dns';
import mongoose from 'mongoose';
import { setTimeout as sleep } from 'node:timers/promises';
import { env } from './env.js';
import { log, shutdown } from '../utils/runtime.js';
mongoose.set('bufferCommands', false);
export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    log.warn('Database is not configured');
    return false;
  }
  if (uri.startsWith('mongodb+srv://') && process.env.MONGODB_DNS_SERVERS)
    dns.setServers(
      process.env.MONGODB_DNS_SERVERS.split(',')
        .map((v) => v.trim())
        .filter(Boolean)
    );
  for (
    let attempt = 1;
    attempt <= env.MONGODB_CONNECT_RETRIES && !shutdown.signal.aborted;
    attempt++
  ) {
    try {
      await mongoose.connect(uri, {
        minPoolSize: env.MONGODB_MIN_POOL_SIZE,
        maxPoolSize: env.MONGODB_MAX_POOL_SIZE,
        serverSelectionTimeoutMS: env.MONGODB_SELECTION_TIMEOUT_MS,
        maxIdleTimeMS: 60000,
        waitQueueTimeoutMS: 5000,
      });
      log.info('Database connected');
      return true;
    } catch {
      log.warn({ attempt }, 'Database startup failed');
      if (attempt < env.MONGODB_CONNECT_RETRIES)
        await sleep(Math.min(1000 * 2 ** (attempt - 1), 10000), undefined, {
          signal: shutdown.signal,
        }).catch(() => {});
    }
  }
  return false;
}
mongoose.connection.on('error', () => log.error('Database connection error'));
mongoose.connection.on('disconnected', () => log.warn('Database disconnected'));
