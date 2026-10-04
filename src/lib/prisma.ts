import { PrismaClient, Prisma } from "@/generated/prisma/client";

type PrismaClientSingleton = {
  getInstance(): PrismaClient;
};

declare global {
  var prisma: PrismaClient | undefined;
}

const prismaSingleton: PrismaClientSingleton = {
  getInstance() {
    if (!globalThis.prisma) {
      globalThis.prisma = new PrismaClient({} as Prisma.PrismaClientOptions);
    }
    return globalThis.prisma;
  },
};

export const prisma = prismaSingleton.getInstance();
