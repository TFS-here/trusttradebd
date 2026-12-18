const mongoose = require('mongoose');
const env = require('./env');

const MONGOOSE_OPTIONS = {
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
};

let listenersAttached = false;

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️  MongoDB disconnected. Reconnecting…');
    global.__mongooseConnPromise = null;
  });

  mongoose.connection.on('error', (err) => {
    console.error('❌  MongoDB connection error:', err.message);
    global.__mongooseConnPromise = null;
  });
};

/**
 * Reuses a cached Mongoose connection promise across warm serverless invocations.
 */
const ensureDBConnected = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!global.__mongooseConnPromise) {
    global.__mongooseConnPromise = mongoose
      .connect(env.MONGO_URI, MONGOOSE_OPTIONS)
      .then((conn) => {
        attachConnectionListeners();
        return conn;
      })
      .catch((err) => {
        global.__mongooseConnPromise = null;
        throw err;
      });
  }

  return global.__mongooseConnPromise;
};

const connectDB = async () => {
  const MAX_RETRIES = process.env.VERCEL ? 2 : 5;
  const RETRY_DELAY_MS = process.env.VERCEL ? 1000 : 3000;
  let attempts = 0;

  const connect = async () => {
    try {
      attempts += 1;
      const conn = await ensureDBConnected();
      console.log(`✅  MongoDB connected: ${conn.connection.host} (attempt ${attempts})`);
    } catch (err) {
      console.error(`❌  MongoDB connection failed (attempt ${attempts}/${MAX_RETRIES}): ${err.message}`);

      if (attempts < MAX_RETRIES) {
        console.log(`⏳  Retrying in ${RETRY_DELAY_MS / 1000}s…`);
        await new Promise((res) => setTimeout(res, RETRY_DELAY_MS));
        return connect();
      }

      if (!process.env.VERCEL) {
        console.error('💀  Max retries reached. Exiting process.');
        process.exit(1);
      }
    }
  };

  await connect();
};

module.exports = connectDB;
module.exports.ensureDBConnected = ensureDBConnected;
