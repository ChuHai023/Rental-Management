
import { prisma } from "@/lib/prisma";
import {
  Prisma,
  notification_status,
} from "@/generated/prisma/client";

type NotificationStatus = notification_status;

type CreateOvernightStayRepositoryInput = {
  contract_id: bigint;
  tenant_profile_id: bigint;
  reported_by_user_id: bigint;
  guest_name: string;
  guest_identity_number?: string | null;
  guest_phone?: string | null;
  guest_address?: string | null;
  check_in_at: Date;
  check_out_at: Date;
  note?: string | null;
  notification_status: NotificationStatus;
};

type UpdateOvernightStayRepositoryInput = {
  guest_name?: string;
  guest_identity_number?: string | null;
  guest_phone?: string | null;
  guest_address?: string | null;
  check_in_at?: Date;
  check_out_at?: Date;
  actual_check_out_at?: Date | null;
  note?: string | null;
};

type CompleteNotificationInput = {
  notification_status: "COMPLETED";
  notified_by: bigint;
  notification_at: Date;
  rejection_reason: null;
};

type RejectNotificationInput = {
  notification_status: "REJECTED";
  notified_by: bigint;
  notification_at: Date;
  rejection_reason: string;
};

const tenantInclude = {
  rental_contracts: {
    include: {
      rooms: true,
    },
  },
  profiles: true,
} satisfies Prisma.overnight_staysInclude;

const landlordInclude = {
  rental_contracts: {
    include: {
      rooms: true,
    },
  },
  profiles: true,
  users: true,
  admins_overnight_stays_notified_byToadmins: true,
} satisfies Prisma.overnight_staysInclude;

export const overnightStayRepository = {
  // ==========================================
  // PROFILE
  // ==========================================

  findProfileByUserId(userId: bigint) {
    return prisma.profiles.findUnique({
      where: {
        user_id: userId,
      },
    });
  },

  // ==========================================
  // CONTRACT
  // ==========================================

  findActiveContract(contractId: bigint, profileId: bigint) {
    return prisma.rental_contracts.findFirst({
      where: {
        id: contractId,
        status: "ACTIVE",
        contract_tenants: {
          some: {
            profile_id: profileId,
            status: "ACTIVE",
            left_at: null,
          },
        },
      },
      include: {
        rooms: true,
      },
    });
  },

  // ==========================================
  // TENANT - CREATE
  // ==========================================

  create(data: CreateOvernightStayRepositoryInput) {
    return prisma.overnight_stays.create({
      data: {
        contract_id: data.contract_id,
        tenant_profile_id: data.tenant_profile_id,
        reported_by_user_id: data.reported_by_user_id,
        guest_name: data.guest_name,
        guest_identity_number: data.guest_identity_number,
        guest_phone: data.guest_phone,
        guest_address: data.guest_address,
        check_in_at: data.check_in_at,
        check_out_at: data.check_out_at,
        note: data.note,
        notification_status: data.notification_status,
      },
      include: tenantInclude,
    });
  },

  // ==========================================
  // TENANT - LIST
  // ==========================================

  findManyByTenant(
    roomIds: bigint[],
    skip: number,
    take: number,
    status?: NotificationStatus
  ) {
    return prisma.overnight_stays.findMany({
      where: {
        rental_contracts: {
          is: {
            room_id: {
              in: roomIds,
            },
          },
        },
        ...(status ? { notification_status: status } : {}),
      },
      include: tenantInclude,
      orderBy: [
        {
          created_at: "desc",
        },
        {
          id: "desc",
        },
      ],
      skip,
      take,
    });
  },

  countByTenant(
    roomIds: bigint[],
    status?: NotificationStatus
  ) {
    return prisma.overnight_stays.count({
      where: {
        rental_contracts: {
          is: {
            room_id: {
              in: roomIds,
            },
          },
        },
        ...(status ? { notification_status: status } : {}),
      },
    });
  },

  // ==========================================
  // TENANT - STATISTICS
  // ==========================================

  async getTenantStatistics(roomIds: bigint[]) {
    const grouped = await prisma.overnight_stays.groupBy({
      by: ["notification_status"],
      where: {
        rental_contracts: {
          is: {
            room_id: {
              in: roomIds,
            },
          },
        },
      },
      _count: {
        _all: true,
      },
    });

    const statistics = {
      total: 0,
      pending: 0,
      completed: 0,
      cancelled: 0,
      rejected: 0,
    };

    for (const item of grouped) {
      const count = item._count._all;

      statistics.total += count;

      switch (item.notification_status) {
        case "PENDING":
          statistics.pending = count;
          break;

        case "COMPLETED":
          statistics.completed = count;
          break;

        case "CANCELLED":
          statistics.cancelled = count;
          break;

        case "REJECTED":
          statistics.rejected = count;
          break;
      }
    }

    return statistics;
  },

  // ==========================================
  // TENANT - DETAIL
  // ==========================================

  findByRoomIds(id: bigint, roomIds: bigint[]) {
    return prisma.overnight_stays.findFirst({
      where: {
        id,
        rental_contracts: {
          is: {
            room_id: {
              in: roomIds,
            },
          },
        },
      },
      include: tenantInclude,
    });
  },

  // ==========================================
  // TENANT - UPDATE
  // ==========================================

  async updateIfPending(
    id: bigint,
    profileId: bigint,
    data: UpdateOvernightStayRepositoryInput
  ) {
    const result = await prisma.overnight_stays.updateMany({
      where: {
        id,
        tenant_profile_id: profileId,
        notification_status: "PENDING",
      },
      data,
    });

    if (result.count === 0) {
      return null;
    }

    return prisma.overnight_stays.findFirst({
      where: {
        id,
        tenant_profile_id: profileId,
      },
      include: tenantInclude,
    });
  },

  // ==========================================
  // TENANT - WITHDRAW PENDING
  // ==========================================

  async deleteIfPending(id: bigint, profileId: bigint) {
    const result = await prisma.overnight_stays.deleteMany({
      where: {
        id,
        tenant_profile_id: profileId,
        notification_status: "PENDING",
      },
    });

    return result.count > 0;
  },

  // ==========================================
  // TENANT - CANCEL COMPLETED
  // ==========================================

  async cancelIfCompleted(id: bigint, profileId: bigint) {
    const result = await prisma.overnight_stays.updateMany({
      where: {
        id,
        tenant_profile_id: profileId,
        notification_status: "COMPLETED",
      },
      data: {
        notification_status: "CANCELLED",
      },
    });

    if (result.count === 0) {
      return null;
    }

    return prisma.overnight_stays.findFirst({
      where: {
        id,
        tenant_profile_id: profileId,
      },
      include: tenantInclude,
    });
  },

  // ==========================================
  // LANDLORD - LIST
  // ==========================================

  findManyForLandlord(
    skip: number,
    take: number,
    status?: NotificationStatus
  ) {
    return prisma.overnight_stays.findMany({
      where: {
        ...(status ? { notification_status: status } : {}),
      },
      include: landlordInclude,
      orderBy: [
        {
          created_at: "desc",
        },
        {
          id: "desc",
        },
      ],
      skip,
      take,
    });
  },

  countForLandlord(status?: NotificationStatus) {
    return prisma.overnight_stays.count({
      where: {
        ...(status ? { notification_status: status } : {}),
      },
    });
  },

  // ==========================================
  // LANDLORD - STATISTICS
  // ==========================================

  async getLandlordStatistics() {
    const grouped = await prisma.overnight_stays.groupBy({
      by: ["notification_status"],
      _count: {
        _all: true,
      },
    });

    const statistics = {
      total: 0,
      pending: 0,
      completed: 0,
      cancelled: 0,
      rejected: 0,
    };

    for (const item of grouped) {
      const count = item._count._all;

      statistics.total += count;

      switch (item.notification_status) {
        case "PENDING":
          statistics.pending = count;
          break;

        case "COMPLETED":
          statistics.completed = count;
          break;

        case "CANCELLED":
          statistics.cancelled = count;
          break;

        case "REJECTED":
          statistics.rejected = count;
          break;
      }
    }

    return statistics;
  },

  // ==========================================
  // LANDLORD - DETAIL
  // ==========================================

  findById(id: bigint) {
    return prisma.overnight_stays.findUnique({
      where: {
        id,
      },
      include: landlordInclude,
    });
  },

  // ==========================================
  // LANDLORD - COMPLETE NOTIFICATION
  // ==========================================

  async completeIfPending(
    id: bigint,
    landlordId: bigint
  ) {
    const data: CompleteNotificationInput = {
      notification_status: "COMPLETED",
      notified_by: landlordId,
      notification_at: new Date(),
      rejection_reason: null,
    };

    const result = await prisma.overnight_stays.updateMany({
      where: {
        id,
        notification_status: "PENDING",
      },
      data,
    });

    if (result.count === 0) {
      return null;
    }

    return prisma.overnight_stays.findUnique({
      where: {
        id,
      },
      include: landlordInclude,
    });
  },

  // ==========================================
  // LANDLORD - REJECT NOTIFICATION
  // ==========================================

  async rejectIfPending(
    id: bigint,
    landlordId: bigint,
    rejectionReason: string
  ) {
    const data: RejectNotificationInput = {
      notification_status: "REJECTED",
      notified_by: landlordId,
      notification_at: new Date(),
      rejection_reason: rejectionReason.trim(),
    };

    const result = await prisma.overnight_stays.updateMany({
      where: {
        id,
        notification_status: "PENDING",
      },
      data,
    });

    if (result.count === 0) {
      return null;
    }

    return prisma.overnight_stays.findUnique({
      where: {
        id,
      },
      include: landlordInclude,
    });
  },

  // ==========================================
  // TENANT - ACTIVE ROOM IDS
  // ==========================================

  findActiveTenantRoomIds(profileId: bigint) {
    return prisma.contract_tenants.findMany({
      where: {
        profile_id: profileId,
        status: "ACTIVE",
        left_at: null,
        rental_contracts: {
          is: {
            status: "ACTIVE",
          },
        },
      },
      select: {
        rental_contracts: {
          select: {
            room_id: true,
          },
        },
      },
    });
  },
};
