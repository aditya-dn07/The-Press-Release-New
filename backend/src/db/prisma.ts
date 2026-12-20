import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "../config/env.js";

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

// A sleeping Neon compute can take several seconds to accept the first connection, which is
// longer than Prisma's default 2 s wait to start a transaction (error P2028). Wait up to 10 s.
export const prisma = new PrismaClient({
  adapter,
  transactionOptions: { maxWait: 10_000, timeout: 15_000 },
});
