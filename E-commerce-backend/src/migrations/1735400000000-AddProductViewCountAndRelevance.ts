import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductViewCountAndRelevance1735400000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE products
        ADD COLUMN IF NOT EXISTS view_count INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS relevance_score INTEGER NOT NULL DEFAULT 0;

      CREATE INDEX IF NOT EXISTS idx_products_popularity ON products (project_id, view_count DESC)
        WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_products_relevance ON products (project_id, relevance_score DESC)
        WHERE deleted_at IS NULL;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_products_relevance;
      DROP INDEX IF EXISTS idx_products_popularity;
      ALTER TABLE products
        DROP COLUMN IF EXISTS relevance_score,
        DROP COLUMN IF EXISTS view_count;
    `);
  }
}
