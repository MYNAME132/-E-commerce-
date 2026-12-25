import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveProductDisplayOrder1735500000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_products_project_order;
      ALTER TABLE products DROP COLUMN IF EXISTS display_order;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE products ADD COLUMN IF NOT EXISTS display_order INTEGER;
      CREATE INDEX IF NOT EXISTS idx_products_project_order
        ON products (project_id, display_order, created_at)
        WHERE deleted_at IS NULL;
    `);
  }
}
