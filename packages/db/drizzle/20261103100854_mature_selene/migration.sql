CREATE TYPE "ticket_analysis_failure" AS ENUM('provider_unavailable', 'invalid_response', 'timed_out');--> statement-breakpoint
CREATE TYPE "ticket_analysis_status" AS ENUM('pending', 'processing', 'completed', 'failed');--> statement-breakpoint
CREATE TABLE "ticket_analysis" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"ticket_id" uuid NOT NULL,
	"status" "ticket_analysis_status" DEFAULT 'pending'::"ticket_analysis_status" NOT NULL,
	"category" "ticket_category",
	"priority" "ticket_priority",
	"summary" text,
	"suggested_reply" text,
	"failure_reason" "ticket_analysis_failure",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "ticket_analysis_ticket_created_idx" ON "ticket_analysis" ("ticket_id","created_at");--> statement-breakpoint
ALTER TABLE "ticket_analysis" ADD CONSTRAINT "ticket_analysis_ticket_id_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE CASCADE;