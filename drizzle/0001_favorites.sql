CREATE TABLE "favorites" (
	"user_id" uuid NOT NULL,
	"media_type" "media_type" NOT NULL,
	"media_id" integer NOT NULL,
	"title" text NOT NULL,
	"year" text NOT NULL,
	"poster" text,
	"backdrop" text,
	"rating" real NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "favorites_user_id_media_type_media_id_pk" PRIMARY KEY("user_id","media_type","media_id")
);
--> statement-breakpoint
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "favorites_newest" ON "favorites" USING btree ("user_id","created_at" DESC NULLS LAST);