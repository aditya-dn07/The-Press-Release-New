// Seeds the country, industries, regions and the admin account (from ADMIN_EMAIL and ADMIN_PASSWORD). Safe to run more than once.
// Demo releases are seeded separately with `npm run seed:demo`.
import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/client.js";
import {
  describeAdminSync,
  syncAdminAccount,
  adminSettingsProblems,
} from "../src/services/admin-account.js";
import { slugify } from "../src/services/slug.js";
import { country, industries, regions } from "../seed-data/taxonomy.js";

if (existsSync(".env")) process.loadEnvFile(".env");

const parsed = z
  .object({
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    ADMIN_EMAIL: z.string().default(""),
    ADMIN_PASSWORD: z.string().default(""),
  })
  .safeParse(process.env);

if (!parsed.success) {
  console.error("Seed cannot run:");
  for (const i of parsed.error.issues) console.error(`  - ${i.path.join(".")}: ${i.message}`);
  process.exit(1);
}
const env = parsed.data;
const adminSettings = { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD };
const adminProblems = adminSettingsProblems(adminSettings);
if (adminProblems.length) {
  console.error("Seed cannot run: the admin settings in backend/.env are invalid:");
  for (const p of adminProblems) console.error(`  - ${p}`);
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });

async function main() {
  await prisma.country.upsert({
    where: { code: country.code },
    update: { name: country.name },
    create: country,
  });

  for (const [i, name] of industries.entries()) {
    const slug = slugify(name);
    await prisma.industry.upsert({
      where: { slug },
      update: { name, sortOrder: i },
      create: { name, slug, sortOrder: i },
    });
  }

  for (const [i, name] of regions.entries()) {
    const slug = slugify(name);
    await prisma.region.upsert({
      where: { countryCode_slug: { countryCode: country.code, slug } },
      update: { name, sortOrder: i },
      create: { countryCode: country.code, name, slug, sortOrder: i },
    });
  }

  // The same sync as every backend start: creates the admin or updates it to match .env.
  console.log(describeAdminSync(await syncAdminAccount(prisma, adminSettings)));

  console.log(
    `Seeded: 1 country, ${industries.length} industries, ${regions.length} regions (incl. National).`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
