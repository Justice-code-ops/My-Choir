import mongoose from "mongoose";
import { env } from "./env.js";

const connectionCache = globalThis.__voiceOfLightMongoConnection ??= {
  promise: null,
  connected: false
};

export const connectDB = async () => {
  mongoose.set("strictQuery", true);

  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connectionCache.connected && mongoose.connection.readyState === 0) {
    connectionCache.promise = null;
    connectionCache.connected = false;
  }

  if (!connectionCache.promise) {
    connectionCache.promise = mongoose.connect(env.mongoUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000
    }).then(() => {
      connectionCache.connected = true;
      console.log(`MongoDB connected: ${mongoose.connection.host}`);
      return mongoose.connection;
    }).catch((error) => {
      connectionCache.promise = null;
      throw error;
    });
  }

  return connectionCache.promise;
};

