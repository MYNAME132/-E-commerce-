import { PostgreSqlContainer } from '@testcontainers/postgresql';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Starts one throwaway Postgres container for the whole e2e run and writes its
 * connection details to a temp file. Each spec creates its own database inside
 * this container (see test/utils/app.ts), so parallel jest workers never share
 * a schema or contend over data.
 */
export default async function globalSetup(): Promise<void> {
  const container = await new PostgreSqlContainer('postgres:16-alpine').start();

  const connection = {
    host: container.getHost(),
    port: container.getPort(),
    username: container.getUsername(),
    password: container.getPassword(),
    database: container.getDatabase(),
  };

  fs.writeFileSync(
    path.join(__dirname, '.testcontainer.json'),
    JSON.stringify(connection),
    'utf-8',
  );

  (globalThis as Record<string, unknown>).__PG_CONTAINER__ = container;
}
