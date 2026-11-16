CREATE TYPE "knowledge_publication_state" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "knowledge_visibility" AS ENUM('public', 'internal');--> statement-breakpoint
CREATE TABLE "knowledge_article" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"publication_state" "knowledge_publication_state" DEFAULT 'draft'::"knowledge_publication_state" NOT NULL,
	"draft_title" text NOT NULL,
	"draft_body" text DEFAULT '' NOT NULL,
	"draft_category_id" uuid NOT NULL,
	"draft_visibility" "knowledge_visibility" DEFAULT 'public'::"knowledge_visibility" NOT NULL,
	"published_title" text,
	"published_body" text,
	"published_category_id" uuid,
	"published_visibility" "knowledge_visibility",
	"published_revision" integer,
	"edit_version" integer DEFAULT 1 NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "knowledge_article_draft_category_idx" ON "knowledge_article" ("draft_category_id");--> statement-breakpoint
CREATE INDEX "knowledge_article_published_category_idx" ON "knowledge_article" ("published_category_id");--> statement-breakpoint
CREATE INDEX "knowledge_article_publication_state_idx" ON "knowledge_article" ("publication_state","updated_at","id");--> statement-breakpoint
ALTER TABLE "knowledge_article" ADD CONSTRAINT "knowledge_article_draft_category_id_knowledge_category_id_fkey" FOREIGN KEY ("draft_category_id") REFERENCES "knowledge_category"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "knowledge_article" ADD CONSTRAINT "knowledge_article_k1IG37SwLXxD_fkey" FOREIGN KEY ("published_category_id") REFERENCES "knowledge_category"("id") ON DELETE RESTRICT;