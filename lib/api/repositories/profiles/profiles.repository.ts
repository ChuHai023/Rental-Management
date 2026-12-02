
import {
  admins,
  Prisma,
  profiles,
  users,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { FindManyParams } from "@/lib/types/api.type";

// =====================================
// TYPES
// =====================================

export type ProfileAccountType = "TENANT" | "ADMIN";

export type FindManyProfileParams = FindManyParams & {
  accountType: ProfileAccountType;
};

export type ProfileWithUser = Prisma.profilesGetPayload<{
  include: {
    users: true;
    admins: true;
  };
}>;

export type ProfileWithUserV2 = Prisma.profilesGetPayload<{
  include: {
    users: true;
    admins: true;
    contract_tenants: {
      where: {
        rental_contracts: {
          status: "ACTIVE";
        };
      };
      include: {
        rental_contracts: {
          include: {
            rooms: true;
          };
        };
      };
    };
  };
}>;

type FindManyResultProfile = {
  profiles: ProfileWithUser[];
  total: number;
};

// =====================================
// REPOSITORY
// =====================================

export const profileRepository = {
  // =====================================
  // Lấy danh sách hồ sơ theo loại tài khoản
  // TENANT: Người thuê
  // ADMIN: Quản trị viên
  // =====================================

  findMany: async ({
    page = 1,
    limit = 10,
    keyword,
    accountType,
  }: FindManyProfileParams): Promise<FindManyResultProfile> => {
    const skip = (page - 1) * limit;

    // Điều kiện lọc theo loại tài khoản
    const accountWhere: Prisma.profilesWhereInput =
      accountType === "TENANT"
        ? {
            user_id: { not: null },
            admin_id: null,
          }
        : {
            admin_id: { not: null },
            user_id: null,
          };

    // Điều kiện tìm kiếm
    const keywordWhere: Prisma.profilesWhereInput = keyword
      ? {
          OR: [
            {
              full_name: {
                contains: keyword,
                mode: "insensitive",
              },
            },
            {
              phone: {
                contains: keyword,
                mode: "insensitive",
              },
            },
            {
              identity_number: {
                contains: keyword,
                mode: "insensitive",
              },
            },

            // Tìm email theo loại tài khoản
            ...(accountType === "TENANT"
              ? [
                  {
                    users: {
                      email: {
                        contains: keyword,
                        mode: "insensitive" as const,
                      },
                    },
                  },
                ]
              : [
                  {
                    admins: {
                      email: {
                        contains: keyword,
                        mode: "insensitive" as const,
                      },
                    },
                  },
                ]),
          ],
        }
      : {};

    // Kết hợp điều kiện
    const where: Prisma.profilesWhereInput = {
      AND: [accountWhere, keywordWhere],
    };

    const [profiles, total] = await prisma.$transaction([
      prisma.profiles.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          created_at: "desc",
        },
        include: {
          users: true,
          admins: true,
        },
      }),

      prisma.profiles.count({
        where,
      }),
    ]);

    return {
      profiles,
      total,
    };
  },

  // =====================================
  // Tìm hồ sơ theo ID
  // Kèm thông tin hợp đồng ACTIVE
  // =====================================

  findById: async (
    id: bigint
  ): Promise<ProfileWithUserV2 | null> => {
    return prisma.profiles.findUnique({
      where: { id },
      include: {
        users: true,
        admins: true,
        contract_tenants: {
          where: {
            rental_contracts: {
              status: "ACTIVE",
            },
          },
          include: {
            rental_contracts: {
              include: {
                rooms: true,
              },
            },
          },
        },
      },
    });
  },

  // =====================================
  // Tìm hồ sơ theo Admin ID
  // =====================================

  findByAdminId: async (
    adminId: bigint
  ): Promise<profiles | null> => {
    return prisma.profiles.findUnique({
      where: {
        admin_id: adminId,
      },
    });
  },

  // =====================================
  // Tìm hồ sơ theo User ID
  // =====================================

  findByUserId: async (
    userId: bigint
  ): Promise<ProfileWithUser | null> => {
    return prisma.profiles.findUnique({
      where: {
        user_id: userId,
      },
      include: {
        users: true,
        admins: true,
      },
    });
  },

  // =====================================
  // Tạo hồ sơ người thuê và tài khoản
  // =====================================

  createProfile: async (
    inputProfile: Prisma.profilesCreateInput,
    inputUser: Prisma.usersCreateInput
  ): Promise<{ user: users; profile: profiles }> => {
    try {
      return await prisma.$transaction(async (tx) => {
        console.log("[createProfile] Bắt đầu tạo user");

        const user = await tx.users.create({
          data: inputUser,
        });

        console.log(
          "[createProfile] Tạo user thành công:",
          user.id.toString()
        );

        const profile = await tx.profiles.create({
          data: {
            ...inputProfile,
            users: {
              connect: {
                id: user.id,
              },
            },
          },
        });

        console.log(
          "[createProfile] Tạo profile thành công:",
          profile.id.toString()
        );

        return {
          user,
          profile,
        };
      });
    } catch (error) {
      console.error(
        "[profileRepository.createProfile] Lỗi gốc:",
        error
      );

      if (error instanceof Error) {
        console.error("Tên lỗi:", error.name);
        console.error("Thông báo:", error.message);
        console.error("Stack:", error.stack);
      }

      throw error;
    }
  },

  createAdminProfile: async (
  inputProfile: Prisma.profilesCreateInput,
  inputAdmin: Prisma.adminsCreateInput
): Promise<{ admin: admins; profile: profiles }> => {
  try {
    return await prisma.$transaction(async (tx) => {
      console.log("[createAdminProfile] Bắt đầu tạo admin");

      const admin = await tx.admins.create({
        data: inputAdmin,
      });

      console.log(
        "[createAdminProfile] Tạo admin thành công:",
        admin.id.toString()
      );

      const profile = await tx.profiles.create({
        data: {
          ...inputProfile,
          admins: {
            connect: {
              id: admin.id,
            },
          },
        },
      });

      console.log(
        "[createAdminProfile] Tạo profile thành công:",
        profile.id.toString()
      );

      return {
        admin,
        profile,
      };
    });
  } catch (error) {
    console.error(
      "[profileRepository.createAdminProfile] Lỗi gốc:",
      error
    );

    if (error instanceof Error) {
      console.error("Tên lỗi:", error.name);
      console.error("Thông báo:", error.message);
      console.error("Stack:", error.stack);
    }

    throw error;
  }
},

  // =====================================
  // Cập nhật thông tin hồ sơ
  // =====================================

  updateProfile: async (
    id: bigint,
    input: Prisma.profilesUpdateInput
  ): Promise<profiles> => {
    return prisma.profiles.update({
      where: { id },
      data: input,
    });
  },

  updateAdmin: async (
    id: bigint,
    input: Prisma.adminsUpdateInput,
  ): Promise<admins> => {
    return prisma.admins.update({
      where: { id },
      data: input,
    });
  },

  // =====================================
  // Xóa hồ sơ
  // =====================================

  deleteProfile: async (
    id: bigint
  ): Promise<profiles> => {
    return prisma.profiles.delete({
      where: { id },
    });
  },

  // =====================================
  // Cập nhật tài khoản người thuê
  // =====================================

  updateUser: async (
    id: bigint,
    input: Prisma.usersUpdateInput
  ): Promise<users> => {
    return prisma.users.update({
      where: { id },
      data: input,
    });
  },
};
