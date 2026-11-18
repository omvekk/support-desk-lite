CREATE TYPE "ticket_analysis_reply_status" AS ENUM('not_started', 'processing', 'ready', 'insufficient_knowledge', 'failed');--> statement-breakpoint
ALTER TABLE "ticket_analysis" ADD COLUMN "reply_failure_reason" "ticket_analysis_failure";--> statement-breakpoint
ALTER TABLE "ticket_analysis" ADD COLUMN "reply_status" "ticket_analysis_reply_status" DEFAULT 'not_started'::"ticket_analysis_reply_status" NOT NULL;--> statement-breakpoint
ALTER TABLE "ticket_analysis" ADD COLUMN "basic_completed_at" timestamp with time zone;