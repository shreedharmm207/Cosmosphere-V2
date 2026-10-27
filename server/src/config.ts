import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';
const envJwtSecret = process.env.JWT_SECRET;

// In production, reject startup if secret is missing or default
if (isProduction && (!envJwtSecret || envJwtSecret.includes('dev-super-secret') || envJwtSecret.length < 32)) {
  throw new Error('FATAL SECURITY INVARIANT: In production mode, JWT_SECRET must be explicitly set with at least 32 high-entropy characters.');
}

export const config = {
  isProduction,
  port: Number(process.env.PORT) || 4000,
  host: process.env.HOST || '0.0.0.0',
  jwtSecret: envJwtSecret || 'cosmosphere-dev-super-secret-key-2026-jnnce-cse-dept',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  databasePath: process.env.DATABASE_URL || path.resolve(process.cwd(), 'data', 'cosmosphere.sqlite'),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  disableDevAuth: process.env.DISABLE_DEV_AUTH === 'true' || isProduction,
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  collegeName: process.env.COLLEGE_NAME || 'Jawaharlal Nehru New College of Engineering, Shivamogga',
  departmentName: process.env.DEPARTMENT_NAME || 'Department of Computer Science & Engineering',
  departmentCode: process.env.DEPARTMENT_CODE || 'CSE',
};
