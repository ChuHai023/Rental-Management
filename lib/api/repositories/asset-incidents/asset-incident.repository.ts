import {
  Prisma,
  asset_condition,
  incident_status,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const incidentInclude = {
  room_assets: {
    select: {
      id: true,
      name: true,
      condition: true,
    },
  },
  rental_contracts: {
    select: {
      id: true,
      contract_number: true,
      rooms: {
        select: {
          id: true,
          room_number: true,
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
          phone: true,
        },
      },
    },
  },
  asset_incident_updates: {
    orderBy: {
      created_at: "desc" as const,
    },
    include: {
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
    },
  },
} satisfies Prisma.asset_incidentsInclude;

export const assetIncidentRepository = {
  // Tìm hợp đồng đang hoạt động của người thuê
  // Tìm hợp đồng đang hoạt động theo hợp đồng người thuê đã chọn
  findActiveTenantContractById(userId: bigint, contractId: bigint) {
    return prisma.contract_tenants.findFirst({
      where: {
        contract_id: contractId,
        status: "ACTIVE",
        left_at: null,
        profiles: {
          is: {
            user_id: userId,
          },
        },
        rental_contracts: {
          is: {
            status: "ACTIVE",
          },
        },
      },
      include: {
        rental_contracts: {
          include: {
            rooms: {
              select: {
                id: true,
                room_number: true,
              },
            },
          },
        },
      },
    });
  },

  // Tìm tài sản thuộc phòng
  findRoomAsset(assetId: bigint, roomId: bigint) {
    return prisma.room_assets.findFirst({
      where: {
        id: assetId,
        room_id: roomId,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
      },
    });
  },

  // Người thuê tạo báo cáo sự cố
  create(data: Prisma.asset_incidentsCreateInput, userId: bigint) {
    return prisma.$transaction(async (tx) => {
      const incident = await tx.asset_incidents.create({
        data,
      });

      await tx.asset_incident_updates.create({
        data: {
          incident_id: incident.id,
          updated_by_user_id: userId,
          old_status: null,
          new_status: incident_status.PENDING,
          note: "Người thuê gửi báo cáo sự cố",
        },
      });

      return tx.asset_incidents.findUniqueOrThrow({
        where: {
          id: incident.id,
        },
        include: incidentInclude,
      });
    });
  },

  // Danh sách sự cố của người thuê
  findTenantIncidents(roomIds: bigint[], skip: number, take: number) {
    return prisma.$transaction(async (tx) => {
      const where: Prisma.asset_incidentsWhereInput = {
        rental_contracts: {
          is: {
            room_id: {
              in: roomIds,
            },
          },
        },
      };

      const [items, total] = await Promise.all([
        tx.asset_incidents.findMany({
          where,
          include: incidentInclude,
          orderBy: {
            created_at: "desc",
          },
          skip,
          take,
        }),

        tx.asset_incidents.count({ where }),
      ]);

      return {
        items,
        pagination: {
          total,
          page: Math.floor(skip / take) + 1,
          limit: take,
          totalPages: Math.ceil(total / take),
        },
      };
    });
  },

  // Danh sách sự cố của chủ trọ
  findLandlordIncidents(
    where: Prisma.asset_incidentsWhereInput,
    skip: number,
    take: number,
  ) {
    return prisma.$transaction(async (tx) => {
      const [items, total] = await Promise.all([
        tx.asset_incidents.findMany({
          where,
          include: incidentInclude,
          orderBy: {
            created_at: "desc",
          },
          skip,
          take,
        }),

        tx.asset_incidents.count({ where }),
      ]);

      return {
        items,
        pagination: {
          total,
          page: Math.floor(skip / take) + 1,
          limit: take,
          totalPages: Math.ceil(total / take),
        },
      };
    });
  },

  // Tìm chi tiết sự cố
  findById(id: bigint) {
    return prisma.asset_incidents.findUnique({
      where: {
        id,
      },
      include: incidentInclude,
    });
  },

  // // Chủ trọ cập nhật trạng thái sự cố
  // async updateStatus(params: {
  //   id: bigint;
  //   updatedBy: bigint;
  //   oldStatus: incident_status;
  //   newStatus: incident_status;
  //   note?: string;
  // }) {
  //   return prisma.$transaction(async (tx) => {
  //     const result = await tx.asset_incidents.updateMany({
  //       where: {
  //         id: params.id,
  //         status: params.oldStatus,
  //       },
  //       data: {
  //       status: params.newStatus,

  //       resolution_note:
  //         params.newStatus === incident_status.RESOLVED ||
  //         params.newStatus === incident_status.REJECTED
  //           ? params.note ?? null
  //           : null,

  //       resolved_by_admin_id:
  //         params.newStatus === incident_status.RESOLVED
  //           ? params.updatedBy
  //           : null,

  //       resolved_at:
  //         params.newStatus === incident_status.RESOLVED
  //           ? new Date()
  //           : null,

  //       updated_at: new Date(),
  //     },
  //     });

  //     if (result.count !== 1) {
  //       return null;
  //     }

  //     await tx.asset_incident_updates.create({
  //       data: {
  //         incident_id: params.id,
  //         updated_by_admin_id: params.updatedBy,
  //         old_status: params.oldStatus,
  //         new_status: params.newStatus,
  //         note: params.note?.trim() || null,
  //       },
  //     });

  //     return tx.asset_incidents.findUnique({
  //       where: {
  //         id: params.id,
  //       },
  //       include: incidentInclude,
  //     });
  //   });
  // },

  // Chủ trọ cập nhật trạng thái sự cố
  async updateStatus(params: {
    id: bigint;
    updatedBy: bigint;
    oldStatus: incident_status;
    newStatus: incident_status;
    note?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      // Lấy thông tin sự cố và tài sản liên quan
      const incident = await tx.asset_incidents.findUnique({
        where: {
          id: params.id,
        },
        select: {
          id: true,
          asset_id: true,
        },
      });

      if (!incident) {
        return null;
      }

      // Cập nhật trạng thái sự cố
      const result = await tx.asset_incidents.updateMany({
        where: {
          id: params.id,
          status: params.oldStatus,
        },
        data: {
          status: params.newStatus,

          resolution_note:
            params.newStatus === incident_status.RESOLVED ||
            params.newStatus === incident_status.REJECTED
              ? (params.note ?? null)
              : null,

          resolved_by_admin_id:
            params.newStatus === incident_status.RESOLVED
              ? params.updatedBy
              : null,

          resolved_at:
            params.newStatus === incident_status.RESOLVED ? new Date() : null,

          updated_at: new Date(),
        },
      });

      if (result.count !== 1) {
        return null;
      }

      // Ghi lịch sử cập nhật sự cố
      await tx.asset_incident_updates.create({
        data: {
          incident_id: params.id,
          updated_by_admin_id: params.updatedBy,
          old_status: params.oldStatus,
          new_status: params.newStatus,
          note: params.note?.trim() || null,
        },
      });

      // Đồng bộ tình trạng tài sản trong hệ thống
      if (incident.asset_id !== null) {
        // Khi sự cố chuyển sang đang xử lý
        if (params.newStatus === incident_status.IN_PROGRESS) {
          await tx.room_assets.update({
            where: {
              id: incident.asset_id,
            },
            data: {
              condition: asset_condition.UNDER_REPAIR,
              updated_at: new Date(),
            },
          });
        }

        // Khi sự cố được giải quyết
        if (params.newStatus === incident_status.RESOLVED) {
          // Kiểm tra tài sản còn sự cố nào đang xử lý không
          const otherInProgressIncidents = await tx.asset_incidents.count({
            where: {
              asset_id: incident.asset_id,
              id: {
                not: params.id,
              },
              status: incident_status.IN_PROGRESS,
            },
          });

          // Chỉ chuyển về GOOD khi không còn sự cố đang xử lý
          if (otherInProgressIncidents === 0) {
            await tx.room_assets.update({
              where: {
                id: incident.asset_id,
              },
              data: {
                condition: asset_condition.GOOD,
                updated_at: new Date(),
              },
            });
          }
        }

        // REJECTED và CANCELLED: không thay đổi tình trạng tài sản
      }

      return tx.asset_incidents.findUnique({
        where: {
          id: params.id,
        },
        include: incidentInclude,
      });
    });
  },

  // Tìm danh sách phòng người thuê đang ở
  findActiveTenantRoomIds(userId: bigint) {
    return prisma.contract_tenants.findMany({
      where: {
        status: "ACTIVE",
        left_at: null,
        profiles: {
          is: {
            user_id: userId,
          },
        },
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

  async deleteTenantPending(id: bigint, userId: bigint) {
    return prisma.asset_incidents.deleteMany({
      where: {
        id,
        reported_by: userId,
        status: "PENDING",
      },
    });
  },

  // Người thuê cập nhật báo cáo khi chưa được xét duyệt
  async updateTenantPending(params: {
    id: bigint;
    userId: bigint;
    data: Prisma.asset_incidentsUpdateManyMutationInput;
  }) {
    const result = await prisma.asset_incidents.updateMany({
      where: {
        id: params.id,
        reported_by: params.userId,
        status: incident_status.PENDING,
      },
      data: {
        ...params.data,
        updated_at: new Date(),
      },
    });

    if (result.count !== 1) {
      return null;
    }

    return prisma.asset_incidents.findUnique({
      where: {
        id: params.id,
      },
      include: incidentInclude,
    });
  },
};
