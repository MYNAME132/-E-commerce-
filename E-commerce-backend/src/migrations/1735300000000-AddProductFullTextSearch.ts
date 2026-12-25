import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductFullTextSearch1735300000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_products_fts ON products
        USING GIN (
          to_tsvector('english',
            coalesce(name, '') || ' ' || coalesce(description, ''))
        )
        WHERE deleted_at IS NULL;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_products_fts;
    `);
  }
}
