import { PrismaClient } from ".prisma/intern-client";

declare global {
  // eslint-disable-next-line no-var
  var internPrismaClient: PrismaClient | undefined;
}

export const internPrisma =
  global.internPrismaClient ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.internPrismaClient = internPrisma;
}
