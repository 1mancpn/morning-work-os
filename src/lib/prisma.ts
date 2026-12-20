import { PrismaClient, TaskSource } from "@prisma/client";

// Jira integration disabled — globally exclude legacy Jira-synced tasks from ALL
// reads (lists, counts, aggregates, groupBy) so they disappear from every view
// and every metric in one place. Writes and findUnique-by-id are left untouched.
// To bring Jira tasks back, delete this `.$extends({...})` block.
function createPrisma(): PrismaClient {
  const where = { source: { not: TaskSource.JIRA } };
  const client = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  }).$extends({
    query: {
      task: {
        async findMany({ args, query }) {
          args.where = { ...args.where, ...where };
          return query(args);
        },
        async findFirst({ args, query }) {
          args.where = { ...args.where, ...where };
          return query(args);
        },
        async findFirstOrThrow({ args, query }) {
          args.where = { ...args.where, ...where };
          return query(args);
        },
        async count({ args, query }) {
          args.where = { ...args.where, ...where };
          return query(args);
        },
        async aggregate({ args, query }) {
          args.where = { ...args.where, ...where };
          return query(args);
        },
        async groupBy({ args, query }) {
          args.where = { ...args.where, ...where };
          return query(args);
        },
      },
    },
  });
  // The query-only extension keeps every model method signature identical to the
  // base client, so casting back to PrismaClient is safe and lets callers that
  // expect a plain PrismaClient (e.g. @auth/prisma-adapter) keep type-checking.
  return client as unknown as PrismaClient;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrisma();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
