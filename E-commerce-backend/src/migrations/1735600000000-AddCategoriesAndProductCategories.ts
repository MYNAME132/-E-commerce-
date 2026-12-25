import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCategoriesAndProductCategories1735600000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id"          UUID          NOT NULL DEFAULT gen_random_uuid(),
        "name"        VARCHAR(255)  NOT NULL,
        "description" TEXT,
        "project_id"  UUID          NOT NULL,
        "created_at"  TIMESTAMP     NOT NULL DEFAULT now(),
        "updated_at"  TIMESTAMP     NOT NULL DEFAULT now(),
        "deleted_at"  TIMESTAMP,
        CONSTRAINT "pk_categories" PRIMARY KEY ("id"),
        CONSTRAINT "fk_categories_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_categories_project_name"
        ON "categories" ("project_id", "name")
        WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_categories_project"
        ON "categories" ("project_id")
        WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "product_categories" (
        "category_id" UUID NOT NULL,
        "product_id"  UUID NOT NULL,
        CONSTRAINT "pk_product_categories" PRIMARY KEY ("category_id", "product_id"),
        CONSTRAINT "fk_product_categories_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_product_categories_product"  FOREIGN KEY ("product_id")  REFERENCES "products"("id")  ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_product_categories_product"
        ON "product_categories" ("product_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_product_categories_product"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "product_categories"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_categories_project"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_categories_project_name"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "categories"`);
  }
}
