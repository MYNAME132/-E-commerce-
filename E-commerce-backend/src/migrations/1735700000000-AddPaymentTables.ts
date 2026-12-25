import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPaymentTables1735700000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE payment_status AS ENUM ('payment_pending', 'payment_completed', 'payment_failed');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE outbox_event_status AS ENUM ('outbox_pending', 'outbox_in_progress', 'outbox_processed', 'outbox_failed');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);

    await queryRunner.query(`
      CREATE TABLE "payment_transactions" (
        "id"                   UUID            NOT NULL DEFAULT gen_random_uuid(),
        "order_id"             UUID            NOT NULL,
        "user_id"              UUID            NOT NULL,
        "project_id"           UUID            NOT NULL,
        "amount"               DECIMAL(10, 2)  NOT NULL,
        "status"               payment_status  NOT NULL DEFAULT 'payment_pending',
        "processor_reference"  VARCHAR(255),
        "failure_reason"       TEXT,
        "created_at"           TIMESTAMP       NOT NULL DEFAULT now(),
        "updated_at"           TIMESTAMP       NOT NULL DEFAULT now(),
        "deleted_at"           TIMESTAMP,
        CONSTRAINT "pk_payment_transactions"  PRIMARY KEY ("id"),
        CONSTRAINT "fk_pt_order"             FOREIGN KEY ("order_id")   REFERENCES "orders"("id"),
        CONSTRAINT "fk_pt_user"              FOREIGN KEY ("user_id")    REFERENCES "users"("id"),
        CONSTRAINT "fk_pt_project"           FOREIGN KEY ("project_id") REFERENCES "projects"("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_payment_transactions_project_order"
        ON "payment_transactions" ("project_id", "order_id")
        WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_payment_transactions_project_user_created"
        ON "payment_transactions" ("project_id", "user_id", "created_at")
        WHERE deleted_at IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "payment_outbox_events" (
        "id"                       UUID                NOT NULL DEFAULT gen_random_uuid(),
        "payment_transaction_id"   UUID                NOT NULL,
        "project_id"               UUID                NOT NULL,
        "status"                   outbox_event_status NOT NULL DEFAULT 'outbox_pending',
        "payload"                  JSONB               NOT NULL,
        "attempts"                 INTEGER             NOT NULL DEFAULT 0,
        "last_attempted_at"        TIMESTAMP,
        "locked_until"             TIMESTAMP,
        "created_at"               TIMESTAMP           NOT NULL DEFAULT now(),
        "updated_at"               TIMESTAMP           NOT NULL DEFAULT now(),
        "deleted_at"               TIMESTAMP,
        CONSTRAINT "pk_payment_outbox_events"    PRIMARY KEY ("id"),
        CONSTRAINT "uq_outbox_transaction"       UNIQUE ("payment_transaction_id"),
        CONSTRAINT "fk_outbox_transaction"       FOREIGN KEY ("payment_transaction_id")
          REFERENCES "payment_transactions"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_payment_outbox_status_created"
        ON "payment_outbox_events" ("status", "created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_payment_outbox_transaction"
        ON "payment_outbox_events" ("payment_transaction_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payment_outbox_transaction"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payment_outbox_status_created"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "payment_outbox_events"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payment_transactions_project_user_created"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payment_transactions_project_order"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "payment_transactions"`);
    await queryRunner.query(`DROP TYPE IF EXISTS outbox_event_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS payment_status`);
  }
}
