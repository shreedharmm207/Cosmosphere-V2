import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  port: Number(process.env.PORT) || 4000,
  host: process.env.HOST || '0.0.0.0',
  jwtSecret: process.env.JWT_SECRET || 'cosmosphere-dev-super-secret-key-2026-jnnce-cse-dept',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  databasePath: process.env.DATABASE_URL || path.resolve(process.cwd(), 'data', 'cosmosphere.sqlite'),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  collegeName: process.env.COLLEGE_NAME || 'Jawaharlal Nehru New College of Engineering, Shivamogga',
  departmentName: process.env.DEPARTMENT_NAME || 'Department of Computer Science & Engineering',
  departmentCode: process.env.DEPARTMENT_CODE || 'CSE',
};
