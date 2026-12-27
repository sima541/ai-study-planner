import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: process.env.PORT || 5000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/study-planner',
  jwtSecret: process.env.JWT_SECRET || 'study-planner-jwt-secret-key',
  googleApiKey: process.env.GOOGLE_API_KEY,
};