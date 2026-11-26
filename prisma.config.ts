import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Optional here so `prisma generate` (run by `pnpm install`) works before
    // .env exists; commands that touch the database fail clearly without it.
    url: process.env.DATABASE_URL,
  },
});
