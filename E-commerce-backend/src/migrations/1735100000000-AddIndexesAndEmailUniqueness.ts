import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIndexesAndEmailUniqueness1735100000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- Reconcile schema that only ever existed via dev synchronize --------------

      -- products.display_order was added to the entity after InitialSchema
      ALTER TABLE products ADD COLUMN IF NOT EXISTS display_order INTEGER;

      -- the media table was added after InitialSchema and never had a migration
      CREATE TABLE IF NOT EXISTS media (
        id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
        key           VARCHAR(1024) NOT NULL,
        url           TEXT          NOT NULL,
        mime_type     VARCHAR(255)  NOT NULL,
        size          INTEGER       NOT NULL,
        original_name VARCHAR(255)  NOT NULL,
        project_id    UUID          NOT NULL REFERENCES projects(id),
        product_id    UUID          REFERENCES products(id) ON DELETE SET NULL,
        user_id       UUID          REFERENCES users(id) ON DELETE SET NULL,
        created_at    TIMESTAMP     NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMP     NOT NULL DEFAULT NOW(),
        deleted_at    TIMESTAMP
      );

      -- Email uniqueness (scoped per tenant, ignoring soft-deleted rows) --------
      CREATE UNIQUE INDEX IF NOT EXISTS uq_users_project_email
        ON users (project_id, email)
        WHERE deleted_at IS NULL;

      -- Tenant-scoped read/sort paths ------------------------------------------
      CREATE INDEX IF NOT EXISTS idx_products_project_order
        ON products (project_id, display_order, created_at)
        WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_products_project_creator
        ON products (project_id, created_by)
        WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_orders_project_user_created
        ON orders (project_id, user_id, created_at)
        WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_orders_project_created
        ON orders (project_id, created_at)
        WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_media_project_product
        ON media (project_id, product_id)
        WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_media_project_user
        ON media (project_id, user_id)
        WHERE deleted_at IS NULL;

      -- Foreign-key columns Postgres does not auto-index -----------------------
      CREATE INDEX IF NOT EXISTS idx_order_items_order
        ON order_items (order_id);

      CREATE INDEX IF NOT EXISTS idx_order_items_product
        ON order_items (product_id);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_order_items_product;
      DROP INDEX IF EXISTS idx_order_items_order;
      DROP INDEX IF EXISTS idx_media_project_user;
      DROP INDEX IF EXISTS idx_media_project_product;
      DROP INDEX IF EXISTS idx_orders_project_created;
      DROP INDEX IF EXISTS idx_orders_project_user_created;
      DROP INDEX IF EXISTS idx_products_project_creator;
      DROP INDEX IF EXISTS idx_products_project_order;
      DROP INDEX IF EXISTS uq_users_project_email;
    `);
  }
}
