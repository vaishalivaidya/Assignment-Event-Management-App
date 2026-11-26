import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

// One Prisma client (one connection pool) per process. In dev, Next.js hot
// reload re-evaluates modules, so the instance is cached on globalThis.
// The cache remembers which generated PrismaClient class made it: after a
// schema change (`prisma generate`) the class is new, so a stale client that
// doesn't know the new tables is replaced instead of reused.
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaClass?: typeof PrismaClient;
};

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

function getClient(): PrismaClient {
  const cached = globalForPrisma.prisma;
  if (cached && globalForPrisma.prismaClass === PrismaClient) return cached;
  // The stale client is left alone, not disconnected: modules that haven't
  // reloaded yet may still be mid-request with it. Dev only, so an idle
  // extra pool is harmless; production never reuses a cached client.
  return createClient();
}

export const prisma = getClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaClass = PrismaClient;
}
