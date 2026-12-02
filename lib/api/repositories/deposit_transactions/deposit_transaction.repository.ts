import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

const depositTransactionInclude = {
  admins: {
    select: {
      id: true,
      email: true,
      profiles: {
        select: {
          full_name: true,
        },
      },
    },
  },
  users: {
    select: {
      id: true,
      email: true,
      profiles: {
        select: {
          full_name: true,
        },
      },
    },
  },
} satisfies Prisma.deposit_transactionsInclude;

export type DepositTransactionWithCreator =
  Prisma.deposit_transactionsGetPayload<{
    include: typeof depositTransactionInclude;
  }>;

type FindManyResultDepositTransaction = {
  deposit_transactions: DepositTransactionWithCreator[];
  total: number;
};

export const depositTransactionRepository = {
  findMany: async (
    contract_deposit_id: bigint,
    page = 1,
    limit = 10
  ): Promise<FindManyResultDepositTransaction> => {
    const skip = (page - 1) * limit;

    const [deposit_transactions, total] = await prisma.$transaction([
      prisma.deposit_transactions.findMany({
        where: { contract_deposit_id },
        skip,
        take: limit,
        orderBy: { id: "desc" },
        include: depositTransactionInclude,
      }),
      prisma.deposit_transactions.count({
        where: { contract_deposit_id },
      }),
    ]);

    return { deposit_transactions, total };
  },

  findById: async (
    id: bigint
  ): Promise<DepositTransactionWithCreator | null> => {
    return prisma.deposit_transactions.findUnique({
      where: { id },
      include: depositTransactionInclude,
    });
  },
};