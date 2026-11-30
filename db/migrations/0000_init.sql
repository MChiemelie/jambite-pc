CREATE TYPE "public"."activation_status" AS ENUM('pending', 'active', 'expired');--> statement-breakpoint
CREATE TYPE "public"."gender" AS ENUM('male', 'female');--> statement-breakpoint
CREATE TYPE "public"."subject" AS ENUM('english', 'mathematics', 'commerce', 'accounting', 'biology', 'physics', 'chemistry', 'englishlit', 'government', 'crk', 'geography', 'economics', 'irk', 'civiledu', 'history');--> statement-breakpoint
CREATE TABLE "activations" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"product_id" text NOT NULL,
	"code" text NOT NULL,
	"email" text NOT NULL,
	"user_id" text,
	"status" "activation_status",
	"expires_at" timestamp with time zone,
	"major_version" integer,
	"app_version" varchar(32),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activations_code_unique" UNIQUE("code"),
	CONSTRAINT "activations_status_check" CHECK ("activations"."status" = ANY(ARRAY['pending','active','expired']))
);
--> statement-breakpoint
CREATE TABLE "performances" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"user_id" text NOT NULL,
	"practice_id" text NOT NULL,
	"subject" "subject" NOT NULL,
	"score" integer NOT NULL,
	"correct" integer NOT NULL,
	"attempts" integer NOT NULL,
	"total_questions" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "performances_score_check" CHECK ("performances"."score" >= 0 AND "performances"."score" <= 100),
	CONSTRAINT "performances_correct_check" CHECK ("performances"."correct" >= 0),
	CONSTRAINT "performances_attempts_check" CHECK ("performances"."attempts" >= 0),
	CONSTRAINT "performances_total_questions_check" CHECK ("performances"."total_questions" >= 0)
);
--> statement-breakpoint
ALTER TABLE "performances" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "practices" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"user_id" text NOT NULL,
	"timestamp" timestamp with time zone NOT NULL,
	"duration" integer NOT NULL,
	"feedback" text,
	"completed" boolean DEFAULT true NOT NULL,
	"total_score" integer NOT NULL,
	"total_attempts" integer NOT NULL,
	"total_correct" integer NOT NULL,
	"total_questions" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "practices_duration_check" CHECK ("practices"."duration" >= 0),
	CONSTRAINT "practices_total_score_check" CHECK ("practices"."total_score" >= 0),
	CONSTRAINT "practices_total_attempts_check" CHECK ("practices"."total_attempts" >= 0),
	CONSTRAINT "practices_total_correct_check" CHECK ("practices"."total_correct" >= 0),
	CONSTRAINT "practices_total_questions_check" CHECK ("practices"."total_questions" >= 0)
);
--> statement-breakpoint
ALTER TABLE "practices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"fullname" varchar(32) NOT NULL,
	"firstname" varchar(32),
	"lastname" varchar(32),
	"birthday" date,
	"gender" "gender",
	"phone" varchar(15),
	"location" varchar(40),
	"subjects" "subject"[] DEFAULT '{}',
	"ai" boolean DEFAULT false,
	"current_streak" integer DEFAULT 0,
	"longest_streak" integer DEFAULT 0,
	"last_practice" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_current_streak_check" CHECK ("users"."current_streak" >= 0),
	CONSTRAINT "users_longest_streak_check" CHECK ("users"."longest_streak" >= 0),
	CONSTRAINT "users_gender_check" CHECK ("users"."gender" = ANY(ARRAY['male','female']))
);
--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "activations" ADD CONSTRAINT "activations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "performances" ADD CONSTRAINT "performances_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "performances" ADD CONSTRAINT "performances_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practices" ADD CONSTRAINT "practices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "activations_product_id_index" ON "activations" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "activations_user_id_index" ON "activations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "performances_practice_id_index" ON "performances" USING btree ("practice_id");--> statement-breakpoint
CREATE INDEX "performances_user_id_subject_index" ON "performances" USING btree ("user_id","subject");--> statement-breakpoint
CREATE INDEX "practices_user_id_timestamp_index" ON "practices" USING btree ("user_id","timestamp");--> statement-breakpoint
CREATE INDEX "practices_total_score_index" ON "practices" USING btree ("total_score");--> statement-breakpoint
CREATE POLICY "performances_select_own" ON "performances" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.user_id() = "performances"."user_id"));--> statement-breakpoint
CREATE POLICY "practices_select_own" ON "practices" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.user_id() = "practices"."user_id"));--> statement-breakpoint
CREATE POLICY "users_select_own" ON "users" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.user_id() = "users"."id"));