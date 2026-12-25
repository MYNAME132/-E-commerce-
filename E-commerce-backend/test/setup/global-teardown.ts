import { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import * as fs from 'fs';
import * as path from 'path';

export default async function globalTeardown(): Promise<void> {
  const container = (globalThis as Record<string, unknown>).__PG_CONTAINER__ as
    | StartedPostgreSqlContainer
    | undefined;

  if (container) {
    await container.stop();
  }

  const connFile = path.join(__dirname, '.testcontainer.json');

  if (fs.existsSync(connFile)) {
    fs.unlinkSync(connFile);
  }
}
