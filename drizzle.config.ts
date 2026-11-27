import { defineConfig } from "drizzle-kit";

// The PC app does not connect to Neon directly — the web app owns the schema
// and migrations. This config exists so `drizzle-kit generate` can keep the
// local schema file in sync with the web app's database/schema.
export default defineConfig({
  schema: "./src/libraries/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || "",
  },
  strict: true,
  verbose: true,
});
