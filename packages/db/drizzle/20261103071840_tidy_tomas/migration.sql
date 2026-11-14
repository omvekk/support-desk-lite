DROP INDEX "ticket_support_updated_at_idx";--> statement-breakpoint
DROP INDEX "ticket_customer_updated_at_idx";--> statement-breakpoint
CREATE INDEX "ticket_customer_updated_at_idx" ON "ticket" ("customer_id","customer_updated_at","id");--> statement-breakpoint
CREATE INDEX "ticket_assignee_activity_idx" ON "ticket" ("assignee_id","support_updated_at","id");--> statement-breakpoint
CREATE INDEX "ticket_support_activity_idx" ON "ticket" ("support_updated_at","id");