import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Client } from 'pg';
import { randomUUID } from 'crypto';

/** A unique, valid Postgres identifier for a per-spec database. */
export function uniqueDbName(): string {
  const worker = process.env.JEST_WORKER_ID ?? '1';
  return `e2e_${worker}_${randomUUID().replace(/-/g, '')}`;
}

/** Creates a fresh database in the test container via the maintenance DB. */
export async function createDatabase(name: string): Promise<void> {
  const client = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_MAINTENANCE_DB,
  });

  await client.connect();
  await client.query(`CREATE DATABASE "${name}"`);
  await client.end();
}

// Foreign-key-safe deletion order (mirrors the cleanup in src/database/seed.ts).
const TABLES_IN_ORDER = [
  'payment_outbox_events',
  'payment_transactions',
  'order_items',
  'orders',
  'product_categories',
  'media',
  'products',
  'categories',
  'sessions',
];

/**
 * Resets to a known baseline between tests: clears all domain tables and any
 * non-admin users, preserving the startup-seeded project and default admin so
 * each spec starts clean without re-running the seeders.
 */
export async function resetDatabase(app: INestApplication): Promise<void> {
  const dataSource = app.get(DataSource);

  for (const table of TABLES_IN_ORDER) {
    await dataSource.query(`DELETE FROM ${table}`);
  }

  await dataSource.query(`DELETE FROM users WHERE role <> 'admin'`);
}
