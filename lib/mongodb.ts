import { MongoClient } from 'mongodb';

const globalForMongo = globalThis as unknown as {
  __briefreadyMongoClientPromise?: Promise<MongoClient> | null;
};

export async function getMongoClient(): Promise<MongoClient | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    return null;
  }

  if (!globalForMongo.__briefreadyMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 2500,
      connectTimeoutMS: 2500,
    });
    globalForMongo.__briefreadyMongoClientPromise = client.connect().catch(() => {
      globalForMongo.__briefreadyMongoClientPromise = null;
      return Promise.reject(new Error('MongoDB connection unavailable'));
    });
  }

  try {
    return await globalForMongo.__briefreadyMongoClientPromise;
  } catch {
    return null;
  }
}
