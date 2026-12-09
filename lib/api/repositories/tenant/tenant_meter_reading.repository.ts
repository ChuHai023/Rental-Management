
import { meter_type } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export const tenantMeterReadingRepository = {
  // 1. Lấy profile theo userId
  findProfileByUserId: async (userId: bigint) => {
    return prisma.profiles.findUnique({
      where: {
        user_id: userId,
      },
    });
  },

  // 2. Lấy tất cả hợp đồng ACTIVE của người thuê
  findActiveContractTenants: async (profileId: bigint) => {
    return prisma.contract_tenants.findMany({
      where: {
        profile_id: profileId,
        status: "ACTIVE",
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
      orderBy: {
        created_at: "desc",
      },
    });
  },

  // 3. Lấy chỉ số APPROVED gần nhất theo loại đồng hồ
  findLatestApprovedReading: async (
    roomId: bigint,
    contractId: bigint,
    meterType: meter_type
  ) => {
    return prisma.meter_readings.findFirst({
      where: {
        room_id: roomId,
        contract_id: contractId,
        meter_type: meterType,
        status: "APPROVED",
      },
      orderBy: [
        { reading_date: "desc" },
        { id: "desc" },
      ],
    });
  },

  // 4. Lấy lịch sử báo cáo theo hợp đồng
  findTenantReadings: (contractId: bigint) => {
    return prisma.meter_readings.findMany({
      where: {
        contract_id: contractId,
        period_month: {
          not: null,
        },
        period_year: {
          not: null,
        },
      },
      orderBy: [
        { reading_date: "desc" },
        { created_at: "desc" },
        { id: "desc" },
      ],
      include: {
        users: {
          select: {
            id: true,
            profiles: {
              select: {
                full_name: true,
              },
            },
          },
        },
        admins_meter_readings_reviewed_by_admin_idToadmins: {
          select: {
            profiles: {
              select: {
                full_name: true,
              },
            },
          },
        },
      },
    });
  },

 // Thu hồi báo cáo đang chờ duyệt thuộc một trong các hợp đồng ACTIVE
  deletePendingReading: async (
    readingId: bigint,
    userId: bigint,
    contractIds: bigint[]
  ) => {
    return prisma.meter_readings.deleteMany({
      where: {
        id: readingId,
        created_by_user_id: userId,
        contract_id: {
          in: contractIds,
        },
        status: "PENDING",
      },
    });
  },
};
