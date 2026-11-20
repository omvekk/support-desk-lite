CREATE TYPE "provider_type" AS ENUM('analysis', 'embedding');--> statement-breakpoint
CREATE TABLE "provider_configuration" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"provider_type" "provider_type" NOT NULL,
	"display_name" text NOT NULL,
	"base_url" text NOT NULL,
	"model_id" text NOT NULL,
	"api_key_encrypted" text NOT NULL,
	"request_dimensions" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provider_default" (
	"provider_type" "provider_type" PRIMARY KEY,
	"provider_configuration_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "provider_configuration_type_created_idx" ON "provider_configuration" ("provider_type","created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "provider_configuration_type_id_idx" ON "provider_configuration" ("provider_type","id");--> statement-breakpoint
ALTER TABLE "provider_default" ADD CONSTRAINT "provider_default_configuration_fk" FOREIGN KEY ("provider_type","provider_configuration_id") REFERENCES "provider_configuration"("provider_type","id") ON DELETE RESTRICT;