
import {
  admins,
  Prisma,
  profiles,
  type users,
} from "@/generated/prisma/client";

import type { PaginationResult } from "@/lib/types/api.type";

import {
  profileRepository,
  type ProfileWithUser,
  type ProfileWithUserV2,
  type ProfileAccountType,
} from "../../repositories/profiles/profiles.repository";

// =====================================
// TYPES
// =====================================

type GetProfileParams = {
  page?: number;
  limit?: number;
  keyword?: string;
  accountType: ProfileAccountType;
};

// =====================================
// SERVICE
// =====================================

export const profileService = {
  // =====================================
  // Lấy danh sách hồ sơ theo loại tài khoản
  // TENANT: Người thuê
  // ADMIN: Quản trị viên
  // =====================================

  getProfile: async ({
    page = 1,
    limit = 10,
    keyword,
    accountType,
  }: GetProfileParams): Promise<PaginationResult<ProfileWithUser>> => {
    try {
      const { profiles, total } = await profileRepository.findMany({
        page,
        limit,
        keyword,
        accountType,
      });

      return {
        data: profiles,
        total,
        page,
        limit,
        totalPage: Math.ceil(total / limit),
      };
    } catch (error) {
      console.error("profileService.getProfile error:", error);
      throw new Error("SERVER_ERROR");
    }
  },

  // =====================================
  // Lấy hồ sơ theo ID
  // =====================================

  getById: async (id: bigint): Promise<ProfileWithUserV2> => {
    try {
      const profile = await profileRepository.findById(id);

      if (!profile) {
        throw new Error("PROFILE_NOT_FOUND");
      }

      return profile;
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "PROFILE_NOT_FOUND"
      ) {
        throw error;
      }

      throw new Error("SERVER_ERROR");
    }
  },

  // =====================================
  // Lấy hồ sơ theo User ID
  // =====================================

  getByUserId: async (userId: bigint): Promise<ProfileWithUser> => {
    try {
      const profile = await profileRepository.findByUserId(userId);

      if (!profile) {
        throw new Error("PROFILE_NOT_FOUND");
      }

      return profile;
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "PROFILE_NOT_FOUND"
      ) {
        throw error;
      }

      throw new Error("SERVER_ERROR");
    }
  },

  // =====================================
  // Lấy hồ sơ theo Admin ID
  // =====================================

  getByAdminId: async (adminId: bigint): Promise<profiles> => {
    try {
      const profile = await profileRepository.findByAdminId(adminId);

      if (!profile) {
        throw new Error("PROFILE_NOT_FOUND");
      }

      return profile;
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "PROFILE_NOT_FOUND"
      ) {
        throw error;
      }

      throw new Error("SERVER_ERROR");
    }
  },

  // =====================================
  // Tạo hồ sơ người thuê và tài khoản
  // =====================================

  createProfile: async (
    inputProfile: Prisma.profilesCreateInput,
    inputUser: Prisma.usersCreateInput
  ): Promise<{ user: users; profile: profiles }> => {
    try {
      return await profileRepository.createProfile(
        inputProfile,
        inputUser
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          const target = error.meta?.target;

          if (
            Array.isArray(target) &&
            target.some((field) => String(field).includes("email"))
          ) {
            throw new Error("USER_EXISTS");
          }

          throw new Error("PROFILE_EXISTS");
        }

        if (error.code === "P2003") {
          throw new Error("INVALID_RELATION");
        }
      }

      console.error("profileService.createProfile error:", error);
      throw error;
    }
  },

  createAdminProfile: async (
  inputProfile: Prisma.profilesCreateInput,
  inputAdmin: Prisma.adminsCreateInput
): Promise<{ admin: admins; profile: profiles }> => {
  try {
    return await profileRepository.createAdminProfile(
      inputProfile,
      inputAdmin
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        const target = error.meta?.target;

        if (
          Array.isArray(target) &&
          target.some((field) => String(field).includes("email"))
        ) {
          throw new Error("ADMIN_EXISTS");
        }

        throw new Error("PROFILE_EXISTS");
      }

      if (error.code === "P2003") {
        throw new Error("INVALID_RELATION");
      }
    }

    console.error("profileService.createAdminProfile error:", error);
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
    try {
      return await profileRepository.updateProfile(id, input);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          throw new Error("PROFILE_EXISTS");
        }

        if (error.code === "P2025") {
          throw new Error("PROFILE_NOT_FOUND");
        }
      }

      throw new Error("SERVER_ERROR");
    }
  },

  // =====================================
  // Xóa hồ sơ
  // =====================================

  deleteProfile: async (id: bigint): Promise<profiles> => {
    try {
      return await profileRepository.deleteProfile(id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2025") {
          throw new Error("PROFILE_NOT_FOUND");
        }

        if (error.code === "P2003") {
          throw new Error("PROFILE_IN_USE");
        }
      }

      throw new Error("SERVER_ERROR");
    }
  },

  // =====================================
  // Cập nhật tài khoản người thuê
  // =====================================

  updateUser: async (
    id: bigint,
    input: Prisma.usersUpdateInput
  ): Promise<users> => {
    try {
      return await profileRepository.updateUser(id, input);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          throw new Error("USER_EXISTS");
        }

        if (error.code === "P2025") {
          throw new Error("USER_NOT_FOUND");
        }
      }

      throw new Error("SERVER_ERROR");
    }
  },

  updateAdmin: async (
    id: bigint,
    input: Prisma.adminsUpdateInput,
  ): Promise<admins> => {
    try {
      return await profileRepository.updateAdmin(id, input);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          throw new Error("ADMIN_EXISTS");
        }

        if (error.code === "P2025") {
          throw new Error("ADMIN_NOT_FOUND");
        }
      }

      console.error("UPDATE ADMIN SERVICE ERROR:", error);
      throw new Error("SERVER_ERROR");
    }
  },
};
