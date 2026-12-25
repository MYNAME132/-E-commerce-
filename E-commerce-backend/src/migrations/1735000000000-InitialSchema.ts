import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1735000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE user_role AS ENUM ('user', 'admin');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;

      DO $$ BEGIN
        CREATE TYPE order_status AS ENUM ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;

      CREATE TABLE IF NOT EXISTS projects (
        id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        name        VARCHAR(255)  NOT NULL,
        public_key  UUID          NOT NULL UNIQUE DEFAULT gen_random_uuid(),
        private_key UUID          NOT NULL UNIQUE DEFAULT gen_random_uuid(),
        created_at  TIMESTAMP     NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMP     NOT NULL DEFAULT NOW(),
        deleted_at  TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS users (
        id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        email       VARCHAR(255)  NOT NULL,
        password    TEXT,
        name        VARCHAR(100),
        role        user_role     NOT NULL DEFAULT 'user',
        project_id  UUID          NOT NULL REFERENCES projects(id),
        created_at  TIMESTAMP     NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMP     NOT NULL DEFAULT NOW(),
        deleted_at  TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        hash              VARCHAR(64)   NOT NULL UNIQUE,
        refresh_signature VARCHAR(128)  NOT NULL,
        token             TEXT          NOT NULL,
        hash_expires_at   TIMESTAMP     NOT NULL,
        expires_at        TIMESTAMP     NOT NULL,
        user_id           UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        project_id        UUID          NOT NULL REFERENCES projects(id),
        created_at        TIMESTAMP     NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMP     NOT NULL DEFAULT NOW(),
        deleted_at        TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_refresh_signature ON sessions (refresh_signature);

      CREATE TABLE IF NOT EXISTS products (
        id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        name        VARCHAR(255)  NOT NULL,
        description TEXT,
        price       DECIMAL(10,2) NOT NULL,
        stock       INTEGER       NOT NULL DEFAULT 0,
        project_id  UUID          NOT NULL REFERENCES projects(id),
        created_at  TIMESTAMP     NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMP     NOT NULL DEFAULT NOW(),
        deleted_at  TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS orders (
        id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id     UUID          NOT NULL REFERENCES users(id),
        project_id  UUID          NOT NULL REFERENCES projects(id),
        status      order_status  NOT NULL DEFAULT 'pending',
        total_price DECIMAL(10,2) NOT NULL,
        created_at  TIMESTAMP     NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMP     NOT NULL DEFAULT NOW(),
        deleted_at  TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        order_id    UUID          NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id  UUID          NOT NULL REFERENCES products(id),
        quantity    INTEGER       NOT NULL,
        unit_price  DECIMAL(10,2) NOT NULL,
        created_at  TIMESTAMP     NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMP     NOT NULL DEFAULT NOW()
      );
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS order_items;
      DROP TABLE IF EXISTS orders;
      DROP TABLE IF EXISTS products;
      DROP TABLE IF EXISTS sessions;
      DROP TABLE IF EXISTS users;
      DROP TABLE IF EXISTS projects;
      DROP TYPE IF EXISTS order_status;
      DROP TYPE IF EXISTS user_role;
    `);
  }
}
