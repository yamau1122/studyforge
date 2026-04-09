import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  // DATABASE_URL は runtime に解決される（ビルド時は不要）
  ...(process.env["DATABASE_URL"]
    ? { datasource: { url: process.env["DATABASE_URL"] } }
    : {}),
});
