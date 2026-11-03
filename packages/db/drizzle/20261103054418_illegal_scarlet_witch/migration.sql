CREATE TYPE "user_role" AS ENUM('customer', 'agent', 'admin');--> statement-breakpoint
CREATE TYPE "user_status" AS ENUM('active', 'disabled');--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "role" "user_role" DEFAULT 'customer'::"user_role" NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "status" "user_status" DEFAULT 'active'::"user_status" NOT NULL;