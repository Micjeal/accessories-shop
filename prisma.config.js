import "dotenv/config";
import { defineConfig } from "prisma/config";
var prisma_config_default = defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts"
  },
  datasource: {
    url: process.env["DATABASE_URL"]
  }
});
export {
  prisma_config_default as default
};
