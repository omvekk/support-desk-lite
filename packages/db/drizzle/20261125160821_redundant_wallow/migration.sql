ALTER TABLE "user" ADD COLUMN "banned" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "ban_reason" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "ban_expires" timestamp;--> statement-breakpoint
UPDATE "user" SET "banned" = ("status" = 'disabled');--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "user" ALTER COLUMN "role" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "user" ALTER COLUMN "role" SET DATA TYPE text USING "role"::text;--> statement-breakpoint
ALTER TABLE "user" ALTER COLUMN "role" SET DEFAULT 'customer';--> statement-breakpoint
CREATE UNIQUE INDEX "user_email_lower_unique_idx" ON "user" (lower("email"));--> statement-breakpoint
DROP TYPE "user_role";--> statement-breakpoint
DROP TYPE "user_status";
