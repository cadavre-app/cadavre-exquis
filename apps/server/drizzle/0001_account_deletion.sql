ALTER TABLE "users" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
-- The timer no longer pauses automatically (ADR 0009): former auto-paused reservations count as paused.
UPDATE "reservations" SET "state" = 'paused' WHERE "state" = 'auto_paused';
