/**
 * Drizzle ORM schema for the Jambite Neon database.
 *
 * Mirrors the live schema (project soft-fire-38182779, branch
 * br-winter-recipe-b4xgors6, database jambite) and the web app's
 * `database/schema/*` files. The PC app does NOT connect to Neon directly —
 * it reads this schema for types and uses the web API for data.
 *
 * Key design notes:
 * - `users.id` is the Better Auth user id (shared PK with Better Auth's `user` table).
 * - This repo's drizzle-orm 0.45 has no `snakeCase.table`, `withRLS` or
 *   `column.desc()`, so DDL-equivalent names are written explicitly and RLS is
 *   enabled for payments/activations by the Web app, not modeled here.
 * - Enums match the live Postgres types exactly (`subject`, `gender`,
 *   `payment_type`, `activation_status`).
 * - There is no `leaderboard` table: the web app computes the leaderboard on demand.
 */
import { relations, sql } from "drizzle-orm";
import { authenticatedRole, authUid } from "drizzle-orm/neon";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

// ─── Enums (must match the live Postgres types) ─────────────────
export const SUBJECTS = [
  "english",
  "mathematics",
  "commerce",
  "accounting",
  "biology",
  "physics",
  "chemistry",
  "englishlit",
  "government",
  "crk",
  "geography",
  "economics",
  "irk",
  "civiledu",
  "history",
] as const;

export const subjectEnum = pgEnum("subject", SUBJECTS);
export const genderEnum = pgEnum("gender", ["male", "female"]);
export const paymentTypeEnum = pgEnum("payment_type", [
  "trials",
  "tokens",
  "google_billing",
]);
export const activationStatusEnum = pgEnum("activation_status", [
  "pending",
  "active",
  "expired",
]);

// ─── Tables ─────────────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    fullname: varchar("fullname", { length: 32 }).notNull(),
    firstname: varchar("firstname", { length: 32 }),
    lastname: varchar("lastname", { length: 32 }),
    birthday: date("birthday"),
    gender: genderEnum("gender"),
    phone: varchar("phone", { length: 15 }),
    location: varchar("location", { length: 40 }),
    subjects: subjectEnum("subjects").array().default([]),
    ai: boolean("ai").default(false),
    paid: boolean("paid").default(false),
    trials: integer("trials").default(0),
    tokens: integer("tokens").default(0),
    currentStreak: integer("current_streak").default(0),
    longestStreak: integer("longest_streak").default(0),
    lastPractice: timestamp("last_practice", { withTimezone: true }),
    paystackId: bigint("paystack_id", { mode: "number" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check("users_trials_check", sql`${t.trials} >= 0`),
    check("users_tokens_check", sql`${t.tokens} >= 0`),
    check("users_current_streak_check", sql`${t.currentStreak} >= 0`),
    check("users_longest_streak_check", sql`${t.longestStreak} >= 0`),
    check("users_gender_check", sql`${t.gender} = ANY(ARRAY['male','female'])`),
    pgPolicy("users_select_own", {
      as: "permissive",
      to: authenticatedRole,
      for: "select",
      using: authUid(t.id),
    }),
  ],
);

export const practices = pgTable(
  "practices",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull(),
    duration: integer("duration").notNull(),
    feedback: text("feedback"),
    completed: boolean("completed").notNull().default(true),
    totalScore: integer("total_score").notNull(),
    totalAttempts: integer("total_attempts").notNull(),
    totalCorrect: integer("total_correct").notNull(),
    totalQuestions: integer("total_questions").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("practices_user_id_timestamp_index").on(t.userId, t.timestamp),
    index("practices_total_score_index").on(t.totalScore),
    check("practices_duration_check", sql`${t.duration} >= 0`),
    check("practices_total_score_check", sql`${t.totalScore} >= 0`),
    check("practices_total_attempts_check", sql`${t.totalAttempts} >= 0`),
    check("practices_total_correct_check", sql`${t.totalCorrect} >= 0`),
    check("practices_total_questions_check", sql`${t.totalQuestions} >= 0`),
    pgPolicy("practices_select_own", {
      as: "permissive",
      to: authenticatedRole,
      for: "select",
      using: authUid(t.userId),
    }),
  ],
);

export const performances = pgTable(
  "performances",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    practiceId: text("practice_id")
      .notNull()
      .references(() => practices.id, { onDelete: "cascade" }),
    subject: subjectEnum("subject").notNull(),
    score: integer("score").notNull(),
    correct: integer("correct").notNull(),
    attempts: integer("attempts").notNull(),
    totalQuestions: integer("total_questions").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("performances_practice_id_index").on(t.practiceId),
    index("performances_user_id_subject_index").on(t.userId, t.subject),
    check(
      "performances_score_check",
      sql`${t.score} >= 0 AND ${t.score} <= 100`,
    ),
    check("performances_correct_check", sql`${t.correct} >= 0`),
    check("performances_attempts_check", sql`${t.attempts} >= 0`),
    check("performances_total_questions_check", sql`${t.totalQuestions} >= 0`),
    pgPolicy("performances_select_own", {
      as: "permissive",
      to: authenticatedRole,
      for: "select",
      using: authUid(t.userId),
    }),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    reference: text("reference").notNull().unique(),
    transactionId: text("transaction_id").unique(),
    paystackId: bigint("paystack_id", { mode: "number" }),
    type: paymentTypeEnum("type"),
    customerId: text("customer_id"),
    amount: numeric("amount", { precision: 10, scale: 2 }),
    status: text("status"),
    plan: text("plan"),
    currency: text("currency"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    channel: text("channel"),
    customerEmail: text("customer_email"),
    gatewayResponse: text("gateway_response"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("payments_user_id_index").on(t.userId),
    check(
      "payments_type_check",
      sql`${t.type} = ANY(ARRAY['trials','tokens','google_billing'])`,
    ),
  ],
);

export const activations = pgTable(
  "activations",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    productId: text("product_id").notNull(),
    code: text("code").notNull().unique(),
    email: text("email").notNull(),
    userId: text("user_id").references(() => users.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    status: activationStatusEnum("status"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    majorVersion: integer("major_version"),
    appVersion: varchar("app_version", { length: 32 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("activations_product_id_index").on(t.productId),
    index("activations_user_id_index").on(t.userId),
    check(
      "activations_status_check",
      sql`${t.status} = ANY(ARRAY['pending','active','expired'])`,
    ),
  ],
);

// ─── Relations ───────────────────────────────────────────────────

export const usersRelations = relations(users, ({ many }) => ({
  practices: many(practices),
  performances: many(performances),
  payments: many(payments),
  activations: many(activations),
}));

export const practicesRelations = relations(practices, ({ one, many }) => ({
  user: one(users, { fields: [practices.userId], references: [users.id] }),
  performances: many(performances),
}));

export const performancesRelations = relations(performances, ({ one }) => ({
  user: one(users, { fields: [performances.userId], references: [users.id] }),
  practice: one(practices, {
    fields: [performances.practiceId],
    references: [practices.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  user: one(users, { fields: [payments.userId], references: [users.id] }),
}));

export const activationsRelations = relations(activations, ({ one }) => ({
  user: one(users, { fields: [activations.userId], references: [users.id] }),
}));

export const schema = {
  users,
  practices,
  performances,
  payments,
  activations,
  usersRelations,
  practicesRelations,
  performancesRelations,
  paymentsRelations,
  activationsRelations,
};

export default schema;
