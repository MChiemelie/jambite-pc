CREATE TABLE "activations" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"code" text NOT NULL,
	"email" text NOT NULL,
	"user_id" text,
	"status" text,
	"expires_at" timestamp with time zone,
	"major_version" integer,
	"app_version" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "activations_code_unique" UNIQUE("code"),
	CONSTRAINT "activations_status_check" CHECK ("activations"."status" IN ('pending', 'active', 'expired'))
);
--> statement-breakpoint
CREATE TABLE "leaderboard" (
	"id" serial PRIMARY KEY NOT NULL,
	"entries" jsonb NOT NULL,
	"last_updated" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0,
	"unique_users" integer DEFAULT 0,
	CONSTRAINT "leaderboard_count_check" CHECK ("leaderboard"."count" >= 0),
	CONSTRAINT "leaderboard_unique_users_check" CHECK ("leaderboard"."unique_users" >= 0)
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"reference" text NOT NULL,
	"paystack_id" integer,
	"type" text,
	"customer_id" text,
	"amount" numeric(10, 2),
	"status" text,
	"plan" text,
	"currency" text,
	"paid_at" timestamp with time zone,
	"channel" text,
	"customer_email" text,
	"gateway_response" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "payments_reference_unique" UNIQUE("reference"),
	CONSTRAINT "payments_type_check" CHECK ("payments"."type" IN ('trials', 'tokens'))
);
--> statement-breakpoint
CREATE TABLE "performances" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"practice_id" text NOT NULL,
	"subject" text NOT NULL,
	"score" integer NOT NULL,
	"correct" integer NOT NULL,
	"attempts" integer NOT NULL,
	"total_questions" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "performances_score_check" CHECK ("performances"."score" >= 0 AND "performances"."score" <= 100),
	CONSTRAINT "performances_correct_check" CHECK ("performances"."correct" >= 0),
	CONSTRAINT "performances_attempts_check" CHECK ("performances"."attempts" >= 0),
	CONSTRAINT "performances_total_questions_check" CHECK ("performances"."total_questions" >= 0)
);
--> statement-breakpoint
CREATE TABLE "practices" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"timestamp" timestamp with time zone NOT NULL,
	"duration" integer NOT NULL,
	"feedback" text,
	"completed" boolean DEFAULT true,
	"total_score" integer NOT NULL,
	"total_attempts" integer NOT NULL,
	"total_correct" integer NOT NULL,
	"total_questions" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "practices_duration_check" CHECK ("practices"."duration" >= 0),
	CONSTRAINT "practices_total_score_check" CHECK ("practices"."total_score" >= 0),
	CONSTRAINT "practices_total_attempts_check" CHECK ("practices"."total_attempts" >= 0),
	CONSTRAINT "practices_total_correct_check" CHECK ("practices"."total_correct" >= 0),
	CONSTRAINT "practices_total_questions_check" CHECK ("practices"."total_questions" >= 0)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"fullname" text NOT NULL,
	"firstname" text,
	"lastname" text,
	"avatar_url" text,
	"birthday" timestamp with time zone,
	"last_practice" timestamp with time zone,
	"ai" boolean DEFAULT false,
	"trials" integer DEFAULT 0,
	"tokens" integer DEFAULT 0,
	"current_streak" integer DEFAULT 0,
	"longest_streak" integer DEFAULT 0,
	"paid" boolean DEFAULT false,
	"paystack_id" integer,
	"phone" text,
	"location" text,
	"gender" text,
	"subjects" text[],
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_trials_check" CHECK ("users"."trials" >= 0),
	CONSTRAINT "users_tokens_check" CHECK ("users"."tokens" >= 0),
	CONSTRAINT "users_gender_check" CHECK ("users"."gender" IN ('male', 'female'))
);
--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performances" ADD CONSTRAINT "performances_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performances" ADD CONSTRAINT "performances_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practices" ADD CONSTRAINT "practices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_activations_product_id" ON "activations" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "idx_activations_user_id" ON "activations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_payments_user_id" ON "payments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_payments_reference" ON "payments" USING btree ("reference");--> statement-breakpoint
CREATE INDEX "idx_performances_user_id" ON "performances" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_performances_practice_id" ON "performances" USING btree ("practice_id");--> statement-breakpoint
CREATE INDEX "idx_performances_user_subject" ON "performances" USING btree ("user_id","subject");--> statement-breakpoint
CREATE INDEX "idx_practices_user_id" ON "practices" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_practices_timestamp_desc" ON "practices" USING btree ("timestamp" DESC);--> statement-breakpoint
CREATE INDEX "idx_practices_user_timestamp" ON "practices" USING btree ("timestamp" DESC,"user_id");--> statement-breakpoint
CREATE INDEX "idx_practices_total_score_desc" ON "practices" USING btree ("total_score" DESC);--> statement-breakpoint
CREATE INDEX "idx_users_id" ON "users" USING btree ("id");--> statement-breakpoint
CREATE INDEX "idx_users_email" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "idx_users_paid" ON "users" USING btree ("paid");--> statement-breakpoint
CREATE INDEX "idx_users_trials" ON "users" USING btree ("trials");
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trig_users_updated_at
    BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trig_practices_updated_at
    BEFORE UPDATE ON practices FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trig_performances_updated_at
    BEFORE UPDATE ON performances FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trig_payments_updated_at
    BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trig_activations_updated_at
    BEFORE UPDATE ON activations FOR EACH ROW EXECUTE FUNCTION update_updated_at();
