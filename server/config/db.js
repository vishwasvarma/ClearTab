import mongoose from 'mongoose';

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is missing. Copy server/.env.example to server/.env and set it.');
  }

  try {
    mongoose.set('strictQuery', true);
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB connected: ${conn.connection.host} (database: ${conn.connection.name})`);
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      console.error('Check that MongoDB is running and that MONGODB_URI is reachable.');
    }
    throw error;
  }
};

export default connectDB;
