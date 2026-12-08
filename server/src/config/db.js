import mongoose from 'mongoose';
import { env } from './env.js';

let listenersBound = false;

export async function connectDB(uri = env.MONGO_URI) {
  if (!listenersBound) {
    mongoose.connection.on('connected', () => {
      console.log('MongoDB connected');
    });
    mongoose.connection.on('reconnected', () => {
      console.warn('MongoDB reconnected');
    });
    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected');
    });
    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err.message);
    });
    listenersBound = true;
  }

  await mongoose.connect(uri, {
    autoIndex: env.NODE_ENV !== 'production',
  });
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Checks whether the connected MongoDB topology supports multi-document transactions
 * (replica set or mongos). Standalone local instances fall back to compensating writes.
 */
export async function supportsTransactions() {
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    return Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    return false;
  }
}
