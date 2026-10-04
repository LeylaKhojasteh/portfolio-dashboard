import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

type PrismaClientSingleton = {
  getInstance(): PrismaClient;
};

declare global {
  var prisma: PrismaClient | undefined;
}

const prismaSingleton: PrismaClientSingleton = {
  getInstance() {
    if (!globalThis.prisma) {
      const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
      globalThis.prisma = new PrismaClient({ adapter });
    }
    return globalThis.prisma;
  },
};

export const prisma = prismaSingleton.getInstance();
