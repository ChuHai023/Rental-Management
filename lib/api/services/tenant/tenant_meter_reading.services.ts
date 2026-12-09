
import { meter_type } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { tenantMeterReadingRepository } from "@/lib/api/repositories/tenant/tenant_meter_reading.repository";

const meterTypes: meter_type[] = [
  "ELECTRICITY",
  "WATER",
];

export const tenantMeterReadingService = {
  // GET: Lấy dữ liệu báo cáo chỉ số của tất cả phòng đang thuê
  getMyMeterReadings: async (userId: bigint) => {
    try {
      // 1. Kiểm tra tài khoản
      const user = await prisma.users.findUnique({
        where: { id: userId },
        select: {
          id: true,
          role: true,
          status: true,
        },
      });

      if (!user) {
        throw new Error("USER_NOT_FOUND");
      }

      if (user.status !== "ACTIVE") {
        throw new Error("USER_INACTIVE");
      }

      if (user.role !== "TENANT") {
        throw new Error("FORBIDDEN");
      }

      // 2. Lấy profile
      const profile =
        await tenantMeterReadingRepository.findProfileByUserId(userId);

      if (!profile) {
        throw new Error("PROFILE_NOT_FOUND");
      }

      // 3. Lấy tất cả hợp đồng ACTIVE
      const contractTenants =
        await tenantMeterReadingRepository.findActiveContractTenants(
          profile.id
        );

      if (contractTenants.length === 0) {
        throw new Error("ACTIVE_CONTRACT_NOT_FOUND");
      }

      // 4. Lấy dữ liệu riêng cho từng hợp đồng/phòng
      const contracts = await Promise.all(
        contractTenants.map(async (contractTenant) => {
          const contract = contractTenant.rental_contracts;
          const room = contract.rooms;

          // 4.1. Lấy chỉ số APPROVED gần nhất của điện và nước
          const currentReadings = await Promise.all(
            meterTypes.map(async (meterType) => {
              const reading =
                await tenantMeterReadingRepository.findLatestApprovedReading(
                  room.id,
                  contract.id,
                  meterType
                );

              return {
                meterType,

                currentValue: reading
                  ? Number(reading.new_value)
                  : null,

                readingDate: reading
                  ? reading.reading_date
                  : null,

                source: reading
                  ? reading.period_month === null &&
                    reading.period_year === null
                    ? "INITIAL_HANDOVER"
                    : "MONTHLY_REPORT"
                  : null,

                serviceId: reading
                  ? reading.service_id.toString()
                  : null,
              };
            })
          );

          // 4.2. Lấy lịch sử báo cáo của hợp đồng
          const history =
            await tenantMeterReadingRepository.findTenantReadings(
              contract.id
            );

          // 4.3. Định dạng lịch sử
          const formattedHistory = history.map((reading) => ({
            id: reading.id.toString(),

            meterType: reading.meter_type,

            oldValue: Number(reading.old_value),

            newValue: Number(reading.new_value),

            consumption:
              reading.consumption !== null
                ? Number(reading.consumption)
                : 0,

            readingDate: reading.reading_date,

            status: reading.status ?? "PENDING",

            imageUrl: reading.image_url,

            note: reading.note,

            submittedBy: reading.users?.id.toString() ?? null,

            createdByName:
              reading.users?.profiles?.full_name ?? null,

            createdAt: reading.created_at,

            reviewedByName:
              reading
                .admins_meter_readings_reviewed_by_admin_idToadmins
                ?.profiles?.full_name ?? null,

            reviewedAt: reading.reviewed_at,

            reviewNote: reading.review_note,

            periodMonth: reading.period_month,

            periodYear: reading.period_year,

            canWithdraw:
              reading.created_by_user_id === userId &&
              reading.status === "PENDING",
          }));

          // 4.4. Trả dữ liệu của từng phòng
          return {
            room: {
              id: room.id.toString(),
              roomNumber: room.room_number,
            },

            contract: {
              id: contract.id.toString(),
              contractNumber: contract.contract_number,
              startDate: contract.start_date,
              endDate: contract.end_date,
            },

            currentReadings,

            history: formattedHistory,
          };
        })
      );

      // 5. Trả danh sách hợp đồng/phòng
      return {
        contracts,
      };
    } catch (error) {
      console.error(
        "Error get tenant meter readings:",
        error
      );

      const allowedErrors = [
        "USER_NOT_FOUND",
        "USER_INACTIVE",
        "FORBIDDEN",
        "PROFILE_NOT_FOUND",
        "ACTIVE_CONTRACT_NOT_FOUND",
      ];

      if (
        error instanceof Error &&
        allowedErrors.includes(error.message)
      ) {
        throw error;
      }

      throw new Error("SERVER_ERROR");
    }
  },

  // DELETE: Người thuê thu hồi báo cáo đang chờ duyệt
  withdrawMeterReading: async (
    userId: bigint,
    readingId: bigint
  ) => {
    try {
      // 1. Kiểm tra tài khoản
      const user = await prisma.users.findUnique({
        where: { id: userId },
        select: {
          id: true,
          role: true,
          status: true,
        },
      });

      if (!user) {
        throw new Error("USER_NOT_FOUND");
      }

      if (user.status !== "ACTIVE") {
        throw new Error("USER_INACTIVE");
      }

      if (user.role !== "TENANT") {
        throw new Error("FORBIDDEN");
      }

      // 2. Lấy profile
      const profile =
        await tenantMeterReadingRepository.findProfileByUserId(userId);

      if (!profile) {
        throw new Error("PROFILE_NOT_FOUND");
      }

      // 3. Lấy tất cả hợp đồng ACTIVE
      const contractTenants =
        await tenantMeterReadingRepository.findActiveContractTenants(
          profile.id
        );

      if (contractTenants.length === 0) {
        throw new Error("ACTIVE_CONTRACT_NOT_FOUND");
      }

      const contractIds = contractTenants.map(
        (item) => item.rental_contracts.id
      );

      // 4. Thu hồi báo cáo thuộc một trong các hợp đồng ACTIVE
      const result =
        await tenantMeterReadingRepository.deletePendingReading(
          readingId,
          userId,
          contractIds
        );

      if (result.count === 0) {
        throw new Error("READING_NOT_WITHDRAWABLE");
      }

      return {
        success: true,
        message: "WITHDRAW_READING_SUCCESS",
      };
    } catch (error) {
      console.error(
        "Error withdraw tenant meter reading:",
        error
      );

      const allowedErrors = [
        "USER_NOT_FOUND",
        "USER_INACTIVE",
        "FORBIDDEN",
        "PROFILE_NOT_FOUND",
        "ACTIVE_CONTRACT_NOT_FOUND",
        "READING_NOT_WITHDRAWABLE",
      ];

      if (
        error instanceof Error &&
        allowedErrors.includes(error.message)
      ) {
        throw error;
      }

      throw new Error("SERVER_ERROR");
    }
  },
};
