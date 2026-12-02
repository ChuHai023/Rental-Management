


import {
  meter_readings,
  meter_type,
  Prisma,
} from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";

type CreateInitialReadingsInput = {
  roomId: bigint;
  contractId: bigint;
  readingDate: Date;
  note?: string | null;
  electricity: {
    serviceId: bigint;
    value: number;
  };
  water: {
    serviceId: bigint;
    value: number;
  };
};

export const meterReadingRepository = {
  // =====================================
  // TẠO BÁO CÁO CỦA NGƯỜI THUÊ
  // =====================================

  create: async (
    createdByUserId: bigint,
    input: Prisma.meter_readingsCreateInput
  ): Promise<meter_readings> => {
    return prisma.meter_readings.create({
      data: {
        ...input,
        users: {
          connect: {
            id: createdByUserId,
          },
        },
      },
    });
  },

  // =====================================
  // TẠO CHỈ SỐ BÀN GIAO BAN ĐẦU
  // =====================================

  createInitialReadings: async (
    createdByAdminId: bigint,
    input: CreateInitialReadingsInput
  ): Promise<meter_readings[]> => {
    return prisma.$transaction(async (tx) => {
      const electricity = await tx.meter_readings.create({
        data: {
          meter_type: "ELECTRICITY",
          reading_date: input.readingDate,
          note: input.note ?? null,
          old_value: input.electricity.value,
          new_value: input.electricity.value,
          status: "APPROVED",
          period_month: null,
          period_year: null,

          rooms: {
            connect: { id: input.roomId },
          },

          rental_contracts: {
            connect: { id: input.contractId },
          },

          services: {
            connect: { id: input.electricity.serviceId },
          },

          admins_meter_readings_created_by_admin_idToadmins: {
            connect: { id: createdByAdminId },
          },
        },
      });

      const water = await tx.meter_readings.create({
        data: {
          meter_type: "WATER",
          reading_date: input.readingDate,
          note: input.note ?? null,
          old_value: input.water.value,
          new_value: input.water.value,
          status: "APPROVED",
          period_month: null,
          period_year: null,

          rooms: {
            connect: { id: input.roomId },
          },

          rental_contracts: {
            connect: { id: input.contractId },
          },

          services: {
            connect: { id: input.water.serviceId },
          },

          admins_meter_readings_created_by_admin_idToadmins: {
            connect: { id: createdByAdminId },
          },
        },
      });

      return [electricity, water];
    });
  },

  // =====================================
  // CÁC HÀM TRUY VẤN DÙNG CHUNG
  // =====================================

  // Lấy hợp đồng đang hoạt động của phòng
  findActiveContract: async (roomId: bigint) => {
    return prisma.rental_contracts.findFirst({
      where: {
        room_id: roomId,
        status: "ACTIVE",
      },
    });
  },

  // Kiểm tra người thuê có thuộc hợp đồng không
  findContractTenant: async (
    contractId: bigint,
    profileId: bigint
  ) => {
    return prisma.contract_tenants.findFirst({
      where: {
        contract_id: contractId,
        profile_id: profileId,
        status: "ACTIVE",
      },
    });
  },

  // Lấy profile theo userId
  findProfileByUserId: async (userId: bigint) => {
    return prisma.profiles.findUnique({
      where: {
        user_id: userId,
      },
    });
  },

  // Lấy phòng theo ID
  findRoomById: async (id: bigint) => {
    return prisma.rooms.findUnique({
      where: { id },
    });
  },

  // Lấy chỉ số APPROVED gần nhất của từng loại đồng hồ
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

  // Lấy chỉ số bàn giao ban đầu của hợp đồng
  findInitialReadings: async (contractId: bigint) => {
    return prisma.meter_readings.findMany({
      where: {
        contract_id: contractId,
        period_month: null,
        period_year: null,
      },
      orderBy: {
        meter_type: "asc",
      },
    });
  },

  // Kiểm tra báo cáo cùng kỳ của hợp đồng
  findExistingReading: async (
    roomId: bigint,
    contractId: bigint,
    meterType: meter_type,
    month: number,
    year: number
  ) => {
    return prisma.meter_readings.findFirst({
      where: {
        room_id: roomId,
        contract_id: contractId,
        meter_type: meterType,
        period_month: month,
        period_year: year,
        status: {
          in: ["PENDING", "APPROVED"],
        },
      },
    });
  },

  // Lấy danh sách báo cáo theo hợp đồng và kỳ
  findReadingsByContractAndPeriod: async (
    contractId: bigint,
    month: number,
    year: number
  ) => {
    return prisma.meter_readings.findMany({
      where: {
        contract_id: contractId,
        period_month: month,
        period_year: year,
      },
      include: {
        users: {
          include: {
            profiles: true,
          },
        },
        admins_meter_readings_created_by_admin_idToadmins: {
          include: {
            profiles: true,
          },
        },
        admins_meter_readings_reviewed_by_admin_idToadmins: {
          include: {
            profiles: true,
          },
        },
      },
      orderBy: [
        { reading_date: "desc" },
        { id: "desc" },
      ],
    });
  },

  // =====================================
  // DANH SÁCH PHÒNG VÀ BÁO CÁO
  // =====================================

  // Lấy danh sách phòng đang có hợp đồng ACTIVE
  findRoomsWithActiveContracts: async () => {
    return prisma.rooms.findMany({
      where: {
        rental_contracts: {
          some: {
            status: "ACTIVE",
          },
        },
      },
      include: {
        rental_contracts: {
          where: {
            status: "ACTIVE",
          },
          include: {
            contract_tenants: {
              where: {
                status: "ACTIVE",
              },
              include: {
                profiles: true,
              },
            },
          },
        },
      },
      orderBy: {
        room_number: "asc",
      },
    });
  },

  // Lấy tất cả báo cáo chỉ số theo kỳ
  findReadingsByPeriod: async (
    month: number,
    year: number
  ) => {
    return prisma.meter_readings.findMany({
      where: {
        period_month: month,
        period_year: year,
        rental_contracts: {
          status: "ACTIVE",
        },
      },
      include: {
        rooms: true,

        rental_contracts: {
          include: {
            contract_tenants: {
              where: {
                status: "ACTIVE",
              },
              include: {
                profiles: true,
              },
            },
          },
        },

        services: true,

        // Người thuê gửi báo cáo
        users: {
          include: {
            profiles: true,
          },
        },

        // Quản trị viên tạo chỉ số bàn giao
        admins_meter_readings_created_by_admin_idToadmins: {
          include: {
            profiles: true,
          },
        },

        // Quản trị viên xử lý báo cáo
        admins_meter_readings_reviewed_by_admin_idToadmins: {
          include: {
            profiles: true,
          },
        },
      },
      orderBy: [
        { reading_date: "desc" },
        { id: "desc" },
      ],
    });
  },

  // =====================================
  // CHI TIẾT BÁO CÁO
  // =====================================

  findContractById: async (contractId: bigint) => {
    return prisma.rental_contracts.findUnique({
      where: {
        id: contractId,
      },
    });
  },

  // Lấy báo cáo và thông tin người gửi/người xử lý
  findById: async (id: bigint) => {
    return prisma.meter_readings.findUnique({
      where: { id },
      include: {
        users: {
          include: {
            profiles: true,
          },
        },

        admins_meter_readings_created_by_admin_idToadmins: {
          include: {
            profiles: true,
          },
        },

        admins_meter_readings_reviewed_by_admin_idToadmins: {
          include: {
            profiles: true,
          },
        },
      },
    });
  },

  // =====================================
  // DUYỆT / TỪ CHỐI / THU HỒI BÁO CÁO
  // =====================================


  updatePendingStatus: async (
    id: bigint,
    status: "APPROVED" | "REJECTED",
    reviewedByAdminId: bigint,
    reviewNote?: string | null
  ) => {
    return prisma.meter_readings.updateMany({
      where: {
        id,
        status: "PENDING",
      },
      data: {
        status,
        reviewed_by_admin_id: reviewedByAdminId,
        reviewed_at: new Date(),
        review_note: reviewNote ?? null,
      },
    });
  },

};
