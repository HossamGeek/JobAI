import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePhaseOneProbe1796282218754 implements MigrationInterface {
  name = 'CreatePhaseOneProbe1796282218754';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "phase_one_probe" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_phase_one_probe" PRIMARY KEY ("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "phase_one_probe"');
  }
}
