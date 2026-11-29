// Mongoose connection and shared model serialization settings.
import mongoose from 'mongoose';
import { env } from './Env.js';
import { parseMongoTarget } from './MongoTarget.js';
import * as models from '../Models/index.js';

mongoose.set('strictQuery', true);
mongoose.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform(_doc, ret) {
    if (ret._id !== undefined) {
      ret.id = String(ret._id);
      delete ret._id;
    }
    return ret;
  },
});
mongoose.set('toObject', {
  virtuals: true,
  versionKey: false,
  transform(_doc, ret) {
    if (ret._id !== undefined) {
      ret.id = String(ret._id);
      delete ret._id;
    }
    return ret;
  },
});

let connectionPromise = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!connectionPromise) {
    connectionPromise = (async () => {
      const databaseName = env.databaseName;
      const target = parseMongoTarget(env.mongodbUrl);
      if (target.databaseName && target.databaseName !== databaseName) {
        throw new Error('MongoDB connection refused: DATABASE_NAME does not match the database path in MONGODB_URL.');
      }
      if (target.isAtlas && databaseName.toLowerCase() === 'primecare_demo') {
        throw new Error('MongoDB connection refused: primecare_demo cannot be used as the Atlas application database.');
      }
      if (target.hosts.length === 0) {
        throw new Error('MongoDB connection refused: MONGODB_URL does not specify a database host.');
      }

      await mongoose.connect(env.mongodbUrl, {
        dbName: databaseName,
        autoCreate: !env.isProduction,
        autoIndex: !env.isProduction,
        maxPoolSize: 5,
        minPoolSize: 0,
        maxIdleTimeMS: 60_000,
        connectTimeoutMS: 10_000,
        serverSelectionTimeoutMS: process.env.VERCEL === '1' ? 5000 : 10000,
      });
      if (!env.isProduction) {
        await Promise.all(Object.values(models).map((model) => model.init()));
      }
      console.log(`MongoDB connected: ${mongoose.connection.name}`);
      return mongoose.connection;
    })().catch((error) => {
      connectionPromise = null;
      throw error;
    });
  }

  return connectionPromise;
}

export async function disconnectDatabase() {
  connectionPromise = null;
  await mongoose.disconnect();
}

export { mongoose };
