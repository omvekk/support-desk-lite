CREATE TYPE "knowledge_index_state" AS ENUM('pending', 'processing', 'available', 'failed');--> statement-breakpoint
CREATE TABLE "knowledge_chunk" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"article_id" uuid NOT NULL,
	"published_revision" integer NOT NULL,
	"index_submission_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"section_context" text NOT NULL,
	"content" text NOT NULL,
	"embedding" vector(1024) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "knowledge_article" ADD COLUMN "index_submission_id" uuid;--> statement-breakpoint
ALTER TABLE "knowledge_article" ADD COLUMN "index_state" "knowledge_index_state";--> statement-breakpoint
ALTER TABLE "knowledge_article" ADD COLUMN "index_failure_reason" "ticket_analysis_failure";--> statement-breakpoint
CREATE INDEX "knowledge_article_index_submission_idx" ON "knowledge_article" ("index_submission_id");--> statement-breakpoint
CREATE INDEX "knowledge_chunk_article_revision_idx" ON "knowledge_chunk" ("article_id","published_revision");--> statement-breakpoint
CREATE INDEX "knowledge_chunk_submission_ordinal_idx" ON "knowledge_chunk" ("article_id","index_submission_id","ordinal");--> statement-breakpoint
ALTER TABLE "knowledge_chunk" ADD CONSTRAINT "knowledge_chunk_article_id_knowledge_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "knowledge_article"("id") ON DELETE CASCADE;