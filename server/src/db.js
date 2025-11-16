// db.js
import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

// Attempt to connect to a real MongoDB (MONGO_URI). If that fails, fall back
// to an in-memory MongoDB (mongodb-memory-server) so the app can run locally
// without external dependencies.

export const connectDB = async () => {
  const opts = {
    // these options are harmless if mongoose version doesn't need them
    useNewUrlParser: true,
    useUnifiedTopology: true,
  };

  const tryConnect = async (uri) => {
    try {
      const conn = await mongoose.connect(uri, opts);
      console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
      return true;
    } catch (error) {
      console.error(`❌ Error connecting to MongoDB at ${uri}: ${error.message}`);
      return false;
    }
  };

  const configured = process.env.MONGO_URI;
  if (configured) {
    const ok = await tryConnect(configured);
    if (ok) return;
  }

  // Fallback to in-memory MongoDB for local development
  try {
    console.log('ℹ️ Falling back to in-memory MongoDB for local development')
    // Lazy-import to avoid adding dependency unless needed
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    const conn = await mongoose.connect(uri, opts);
    console.log(`✅ Connected to in-memory MongoDB at ${uri}`);
    // Keep reference so mongod isn't garbage collected
    mongoose._mongod = mongod;
  } catch (error) {
    console.error(`❌ Failed to start in-memory MongoDB: ${error.message}`);
    throw error;
  }
};
