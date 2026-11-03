CREATE TYPE "ticket_category" AS ENUM('account', 'usage', 'technical', 'billing', 'feature', 'other');--> statement-breakpoint
CREATE TYPE "ticket_event_type" AS ENUM('created', 'assigned', 'status_changed');--> statement-breakpoint
CREATE TYPE "ticket_message_visibility" AS ENUM('public', 'internal');--> statement-breakpoint
CREATE TYPE "ticket_priority" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "ticket_status" AS ENUM('open', 'in_progress', 'waiting_customer', 'resolved', 'closed');--> statement-breakpoint
CREATE TABLE "round_robin_state" (
	"id" integer PRIMARY KEY,
	"last_agent_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ticket" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"number" serial UNIQUE,
	"customer_id" text NOT NULL,
	"assignee_id" text,
	"subject" text NOT NULL,
	"status" "ticket_status" DEFAULT 'open'::"ticket_status" NOT NULL,
	"category" "ticket_category" DEFAULT 'other'::"ticket_category" NOT NULL,
	"priority" "ticket_priority" DEFAULT 'medium'::"ticket_priority" NOT NULL,
	"category_manually_confirmed" boolean DEFAULT false NOT NULL,
	"priority_manually_confirmed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"customer_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"support_updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ticket_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"ticket_id" uuid NOT NULL,
	"type" "ticket_event_type" NOT NULL,
	"actor_user_id" text,
	"previous_value" text,
	"new_value" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ticket_message" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"ticket_id" uuid NOT NULL,
	"author_id" text NOT NULL,
	"visibility" "ticket_message_visibility" NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "ticket_customer_id_idx" ON "ticket" ("customer_id");--> statement-breakpoint
CREATE INDEX "ticket_assignee_id_idx" ON "ticket" ("assignee_id");--> statement-breakpoint
CREATE INDEX "ticket_customer_updated_at_idx" ON "ticket" ("customer_id","customer_updated_at");--> statement-breakpoint
CREATE INDEX "ticket_support_updated_at_idx" ON "ticket" ("support_updated_at");--> statement-breakpoint
CREATE INDEX "ticket_event_ticket_created_idx" ON "ticket_event" ("ticket_id","created_at");--> statement-breakpoint
CREATE INDEX "ticket_message_ticket_created_idx" ON "ticket_message" ("ticket_id","created_at");--> statement-breakpoint
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_customer_id_user_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "user"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_assignee_id_user_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "ticket_event" ADD CONSTRAINT "ticket_event_ticket_id_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "ticket_event" ADD CONSTRAINT "ticket_event_actor_user_id_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "ticket_message" ADD CONSTRAINT "ticket_message_ticket_id_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "ticket_message" ADD CONSTRAINT "ticket_message_author_id_user_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id") ON DELETE RESTRICT;