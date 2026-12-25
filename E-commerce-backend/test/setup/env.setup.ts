import * as fs from 'fs';
import * as path from 'path';
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  PROJECT_NAME,
  PUBLIC_KEY,
} from '../utils/constants';

/**
 * Runs in every jest worker before the test file (and therefore AppModule) is
 * imported. Points the app at the testcontainer and provides the env the app's
 * ConfigModule + startup seeders read. ConfigModule's dotenv load does not
 * override values already present on process.env, so these win over `.env`.
 *
 * DB_NAME is intentionally NOT set here — each spec creates and selects its own
 * database in createTestApp(), so parallel workers stay isolated. NODE_ENV=test
 * keeps the app's `synchronize` on so it builds the schema in that fresh DB.
 */
const connFile = path.join(__dirname, '.testcontainer.json');
const connection = JSON.parse(fs.readFileSync(connFile, 'utf-8'));

process.env.NODE_ENV = 'test';
process.env.DB_HOST = connection.host;
process.env.DB_PORT = String(connection.port);
process.env.DB_USER = connection.username;
process.env.DB_PASSWORD = connection.password;
// The container's initial database, used only to issue CREATE DATABASE.
process.env.DB_MAINTENANCE_DB = connection.database;

process.env.JWT_SECRET = 'e2e-test-secret';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';

process.env.DEFAULT_PROJECT_NAME = PROJECT_NAME;
process.env.DEFAULT_PROJECT_PUBLIC_KEY = PUBLIC_KEY;
process.env.DEFAULT_ADMIN_EMAIL = ADMIN_EMAIL;
process.env.DEFAULT_ADMIN_PASSWORD = ADMIN_PASSWORD;
