import { MigrationInterface, QueryRunner } from 'typeorm';

export class MediaDisplayOrderAndUserAvatar1735200000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- Orderable gallery position for product media
      ALTER TABLE media ADD COLUMN IF NOT EXISTS display_order INTEGER;

      -- One avatar per user: a plain UNIQUE on user_id. Postgres allows many NULLs,
      -- so product media (user_id NULL) are unaffected. Avatar replacement detaches
      -- the old row (user_id -> NULL) before soft-deleting it, so no collision.
      CREATE UNIQUE INDEX IF NOT EXISTS uq_media_user ON media (user_id);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS uq_media_user;
      ALTER TABLE media DROP COLUMN IF EXISTS display_order;
    `);
  }
}
