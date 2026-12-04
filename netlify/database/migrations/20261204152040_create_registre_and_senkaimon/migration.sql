CREATE TABLE "registre" (
	"section" text PRIMARY KEY,
	"items" jsonb DEFAULT '[]' NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "senkaimon" (
	"id" serial PRIMARY KEY,
	"motif" text NOT NULL,
	"destination" text NOT NULL,
	"shinigami" text DEFAULT '' NOT NULL,
	"personnes" text DEFAULT '' NOT NULL,
	"duree" text DEFAULT '' NOT NULL,
	"materiel" text DEFAULT '' NOT NULL,
	"urgence" boolean DEFAULT false NOT NULL,
	"statut" text DEFAULT 'attente' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
