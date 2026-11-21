CREATE TABLE "embedding_activation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"provider_configuration_id" uuid NOT NULL,
	"model_id" text NOT NULL,
	"base_url" text NOT NULL,
	"request_dimensions" boolean NOT NULL,
	"activated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"superseded_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "knowledge_article" ADD COLUMN "index_activation_id" uuid;--> statement-breakpoint
ALTER TABLE "knowledge_chunk" ADD COLUMN "activation_id" uuid;--> statement-breakpoint
ALTER TABLE "provider_default" ADD COLUMN "embedding_activation_id" uuid;--> statement-breakpoint
CREATE INDEX "embedding_activation_configuration_idx" ON "embedding_activation" ("provider_configuration_id","activated_at");--> statement-breakpoint
CREATE INDEX "knowledge_article_activation_state_idx" ON "knowledge_article" ("index_activation_id","index_state");--> statement-breakpoint
CREATE INDEX "knowledge_chunk_activation_article_idx" ON "knowledge_chunk" ("activation_id","article_id");--> statement-breakpoint
CREATE INDEX "knowledge_chunk_activation_submission_idx" ON "knowledge_chunk" ("activation_id","article_id","index_submission_id");--> statement-breakpoint
CREATE INDEX "provider_default_embedding_activation_idx" ON "provider_default" ("embedding_activation_id");--> statement-breakpoint
ALTER TABLE "embedding_activation" ADD CONSTRAINT "embedding_activation_Q9oGiiQuOe8M_fkey" FOREIGN KEY ("provider_configuration_id") REFERENCES "provider_configuration"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "knowledge_article" ADD CONSTRAINT "knowledge_article_GXV1dpb73jkw_fkey" FOREIGN KEY ("index_activation_id") REFERENCES "embedding_activation"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "knowledge_chunk" ADD CONSTRAINT "knowledge_chunk_activation_id_embedding_activation_id_fkey" FOREIGN KEY ("activation_id") REFERENCES "embedding_activation"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "provider_default" ADD CONSTRAINT "provider_default_embedding_activation_fk" FOREIGN KEY ("embedding_activation_id") REFERENCES "embedding_activation"("id") ON DELETE RESTRICT;