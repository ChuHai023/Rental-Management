
// import { overnightStayRepository } from "@/lib/api/repositories/overnight-stay/overnight-stay.repository";

// import {
//   CreateOvernightStayInput,
//   UpdateOvernightStayInput,
//   validateOvernightStayInput,
// } from "@/lib/utils/overnight-stay.validator";


// // ERROR


// class OvernightStayError extends Error {
//   constructor(
//     message: string,
//     public status: number
//   ) {
//     super(message);
//     this.name = "OvernightStayError";
//   }
// }

// export { OvernightStayError };


// // TYPES


// type NotificationStatus =
//   | "PENDING"
//   | "COMPLETED"
//   | "CANCELLED"
//   | "REJECTED";


// // VALIDATION


// function validatePagination(page: number, limit: number) {
//   if (
//     !Number.isInteger(page) ||
//     page < 1 ||
//     !Number.isInteger(limit) ||
//     limit < 1 ||
//     limit > 100
//   ) {
//     throw new OvernightStayError(
//       "Thông tin phân trang không hợp lệ",
//       400
//     );
//   }
// }

// function validateStatus(
//   status?: string
// ): NotificationStatus | undefined {
//   if (!status) return undefined;

//   const allowed: NotificationStatus[] = [
//     "PENDING",
//     "COMPLETED",
//     "CANCELLED",
//     "REJECTED",
//   ];

//   if (!allowed.includes(status as NotificationStatus)) {
//     throw new OvernightStayError(
//       "Trạng thái thông báo không hợp lệ",
//       400
//     );
//   }

//   return status as NotificationStatus;
// }

// function validateId(id: bigint) {
//   if (id <= 0) {
//     throw new OvernightStayError(
//       "ID thông báo không hợp lệ",
//       400
//     );
//   }
// }

// function validateLandlordId(landlordId: bigint) {
//   if (landlordId <= 0) {
//     throw new OvernightStayError(
//       "Tài khoản chủ trọ không hợp lệ",
//       401
//     );
//   }
// }

// function validateDateRange(
//   checkIn: Date,
//   checkOut: Date
// ) {
//   if (
//     Number.isNaN(checkIn.getTime()) ||
//     Number.isNaN(checkOut.getTime()) ||
//     checkOut <= checkIn
//   ) {
//     throw new OvernightStayError(
//       "Thời gian rời đi phải sau thời gian đến",
//       400
//     );
//   }
// }


// // SERVICE


// export const overnightStayService = {


//   // TENANT - CREATE


//   async create(
//     userId: bigint,
//     input: CreateOvernightStayInput
//   ) {
//     validateOvernightStayInput(input);

//     if (userId <= 0) {
//       throw new OvernightStayError(
//         "Tài khoản không hợp lệ",
//         401
//       );
//     }

//     const profile =
//       await overnightStayRepository.findProfileByUserId(userId);

//     if (!profile) {
//       throw new OvernightStayError(
//         "Không tìm thấy hồ sơ người thuê",
//         404
//       );
//     }

//     const contractId = BigInt(input.contract_id);

//     const contract =
//       await overnightStayRepository.findActiveContract(
//         contractId,
//         profile.id
//       );

//     if (!contract) {
//       throw new OvernightStayError(
//         "Bạn không có quyền thông báo lưu trú cho hợp đồng này",
//         403
//       );
//     }

//     const checkIn = new Date(input.check_in_at);
//     const checkOut = new Date(input.check_out_at);

//     validateDateRange(checkIn, checkOut);

//     return overnightStayRepository.create({
//       contract_id: contract.id,
//       reported_by_user_id: userId,

//       guest_name: input.guest_name.trim(),

//       guest_identity_number:
//         input.guest_identity_number?.trim() || null,

//       guest_phone:
//         input.guest_phone?.trim() || null,

//       guest_address:
//         input.guest_address?.trim() || null,

//       check_in_at: checkIn,
//       check_out_at: checkOut,

//       note: input.note?.trim() || null,

//       notification_status: "PENDING",
//     });
//   },


//   // TENANT - LIST


// async getMyList(
//   userId: bigint,
//   page = 1,
//   limit = 10,
//   rawStatus?: string
// ) {
//   validatePagination(page, limit);

//   if (userId <= 0) {
//     throw new OvernightStayError(
//       "Tài khoản không hợp lệ",
//       401
//     );
//   }

//   const status = validateStatus(rawStatus);

//   const profile =
//     await overnightStayRepository.findProfileByUserId(userId);

//   if (!profile) {
//     throw new OvernightStayError(
//       "Không tìm thấy hồ sơ người thuê",
//       404
//     );
//   }

//   const contracts =
//     await overnightStayRepository.findActiveTenantRoomIds(
//       profile.id
//     );

//   const activeContract =
//     contracts[0]?.rental_contracts ?? null;

//   const contract = activeContract
//     ? {
//         id: activeContract.id.toString(),
//         contract_number: activeContract.contract_number,
//         start_date: activeContract.start_date,
//         end_date: activeContract.end_date,
//       }
//     : null;

//   const roomIds = [
//     ...new Set(
//       contracts.map(
//         (item) => item.rental_contracts.room_id
//       )
//     ),
//   ];

//   if (roomIds.length === 0) {
//     return {
//       contract: null,
//       data: [],
//       pagination: {
//         page,
//         limit,
//         total: 0,
//         totalPages: 0,
//       },
//       statistics: {
//         total: 0,
//         pending: 0,
//         completed: 0,
//         cancelled: 0,
//         rejected: 0,
//       },
//     };
//   }

//   const skip = (page - 1) * limit;

//   const [data, total, statistics] = await Promise.all([
//     overnightStayRepository.findManyByTenant(
//       roomIds,
//       skip,
//       limit,
//       status
//     ),

//     overnightStayRepository.countByTenant(
//       roomIds,
//       status
//     ),

//     overnightStayRepository.getTenantStatistics(
//       roomIds
//     ),
//   ]);

//   return {
//     contract,
//     data,
//     pagination: {
//       page,
//       limit,
//       total,
//       totalPages: Math.ceil(total / limit),
//     },
//     statistics,
//   };
// },


//   // TENANT - DETAIL


//   async getMyDetail(
//     userId: bigint,
//     id: bigint
//   ) {
//     validateId(id);

//     if (userId <= 0) {
//       throw new OvernightStayError(
//         "Tài khoản không hợp lệ",
//         401
//       );
//     }

//     const profile =
//       await overnightStayRepository.findProfileByUserId(userId);

//     if (!profile) {
//       throw new OvernightStayError(
//         "Không tìm thấy hồ sơ người thuê",
//         404
//       );
//     }

//     const contracts =
//       await overnightStayRepository.findActiveTenantRoomIds(
//         profile.id
//       );

//     const roomIds = [
//       ...new Set(
//         contracts.map(
//           (item) => item.rental_contracts.room_id
//         )
//       ),
//     ];

//     if (roomIds.length === 0) {
//       throw new OvernightStayError(
//         "Không tìm thấy thông báo lưu trú",
//         404
//       );
//     }

//     const record =
//       await overnightStayRepository.findByRoomIds(
//         id,
//         roomIds
//       );

//     if (!record || record.reported_by_user_id !== userId) {
//       throw new OvernightStayError(
//         "Không tìm thấy thông báo lưu trú",
//         404
//       );
//     }

//     return record;
//   },


//   // TENANT - UPDATE


//   async update(
//     userId: bigint,
//     id: bigint,
//     input: UpdateOvernightStayInput
//   ) {
//     validateId(id);
//     validateOvernightStayInput(input);

//     const record = await this.getMyDetail(userId, id);

//     if (record.notification_status !== "PENDING") {
//       throw new OvernightStayError(
//         "Chỉ được chỉnh sửa thông báo khi chủ trọ chưa xử lý",
//         400
//       );
//     }

//     const checkIn = new Date(input.check_in_at);
//     const checkOut = new Date(input.check_out_at);

//     validateDateRange(checkIn, checkOut);

//     const updated =
//       await overnightStayRepository.updateIfPending(
//         id,
//         userId,
//         {
//           guest_name: input.guest_name.trim(),

//           guest_identity_number:
//             input.guest_identity_number?.trim() || null,

//           guest_phone:
//             input.guest_phone?.trim() || null,

//           guest_address:
//             input.guest_address?.trim() || null,

//           check_in_at: checkIn,
//           check_out_at: checkOut,

//           note: input.note?.trim() || null,
//         }
//       );

//     if (!updated) {
//       throw new OvernightStayError(
//         "Thông báo đã được chủ trọ xử lý, không thể chỉnh sửa",
//         409
//       );
//     }

//     return updated;
//   },


//   // TENANT - WITHDRAW PENDING


//   async withdraw(
//     userId: bigint,
//     id: bigint
//   ) {
//     validateId(id);

//     const record = await this.getMyDetail(userId, id);

//     if (record.notification_status !== "PENDING") {
//       throw new OvernightStayError(
//         "Chỉ được thu hồi thông báo khi đang chờ chủ trọ xử lý",
//         400
//       );
//     }

//     const deleted =
//       await overnightStayRepository.deleteIfPending(
//         id,
//         userId
//       );

//     if (!deleted) {
//       throw new OvernightStayError(
//         "Thông báo đã được xử lý, không thể thu hồi",
//         409
//       );
//     }

//     return {
//       id: id.toString(),
//       deleted: true,
//     };
//   },


//   // TENANT - CANCEL COMPLETED


//   async cancel(
//     userId: bigint,
//     id: bigint
//   ) {
//     validateId(id);

//     const record = await this.getMyDetail(userId, id);

//     if (record.notification_status !== "COMPLETED") {
//       throw new OvernightStayError(
//         "Chỉ được hủy thông báo đã được chủ trọ xác nhận",
//         400
//       );
//     }

//     const cancelled =
//       await overnightStayRepository.cancelIfCompleted(
//         id,
//         userId
//       );

//     if (!cancelled) {
//       throw new OvernightStayError(
//         "Không thể hủy thông báo, trạng thái đã thay đổi",
//         409
//       );
//     }

//     return cancelled;
//   },


//   // LANDLORD - LIST


//   async getLandlordList(
//     page = 1,
//     limit = 10,
//     rawStatus?: string
//   ) {
//     validatePagination(page, limit);

//     const status = validateStatus(rawStatus);

//     const skip = (page - 1) * limit;

//     const [data, total, statistics] = await Promise.all([
//       overnightStayRepository.findManyForLandlord(
//         skip,
//         limit,
//         status
//       ),

//       overnightStayRepository.countForLandlord(
//         status
//       ),

//       overnightStayRepository.getLandlordStatistics(),
//     ]);

//     return {
//       data,
//       pagination: {
//         page,
//         limit,
//         total,
//         totalPages: Math.ceil(total / limit),
//       },
//       statistics,
//     };
//   },


//   // LANDLORD - DETAIL


//   async getLandlordDetail(id: bigint) {
//     validateId(id);

//     const record =
//       await overnightStayRepository.findById(id);

//     if (!record) {
//       throw new OvernightStayError(
//         "Không tìm thấy thông báo lưu trú",
//         404
//       );
//     }

//     return record;
//   },


//   // LANDLORD - COMPLETE NOTIFICATION


//   async completeNotification(
//     id: bigint,
//     landlordId: bigint
//   ) {
//     validateId(id);
//     validateLandlordId(landlordId);

//     const record = await this.getLandlordDetail(id);

//     if (record.notification_status !== "PENDING") {
//       throw new OvernightStayError(
//         "Thông báo này đã được xử lý trước đó",
//         400
//       );
//     }

//     const completed =
//       await overnightStayRepository.completeIfPending(
//         id,
//         landlordId
//       );

//     if (!completed) {
//       throw new OvernightStayError(
//         "Thông báo đã được xử lý trước đó",
//         409
//       );
//     }

//     return completed;
//   },


//   // LANDLORD - REJECT NOTIFICATION


//   async rejectNotification(
//     id: bigint,
//     landlordId: bigint,
//     rejectionReason: string
//   ) {
//     validateId(id);
//     validateLandlordId(landlordId);

//     if (
//       typeof rejectionReason !== "string" ||
//       !rejectionReason.trim()
//     ) {
//       throw new OvernightStayError(
//         "Vui lòng nhập lý do từ chối",
//         400
//       );
//     }

//     const normalizedReason = rejectionReason.trim();

//     if (normalizedReason.length > 1000) {
//       throw new OvernightStayError(
//         "Lý do từ chối không được vượt quá 1000 ký tự",
//         400
//       );
//     }

//     const record = await this.getLandlordDetail(id);

//     if (record.notification_status !== "PENDING") {
//       throw new OvernightStayError(
//         "Thông báo này đã được xử lý trước đó",
//         400
//       );
//     }

//     const rejected =
//       await overnightStayRepository.rejectIfPending(
//         id,
//         landlordId,
//         normalizedReason
//       );

//     if (!rejected) {
//       throw new OvernightStayError(
//         "Thông báo đã được xử lý trước đó",
//         409
//       );
//     }

//     return rejected;
//   },
// };



import { overnightStayRepository } from "@/lib/api/repositories/overnight-stay/overnight-stay.repository";

import {
  CreateOvernightStayInput,
  UpdateOvernightStayInput,
  validateOvernightStayInput,
} from "@/lib/utils/overnight-stay.validator";

// ======================================================
// ERROR
// ======================================================

class OvernightStayError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
    this.name = "OvernightStayError";
  }
}

export { OvernightStayError };

// ======================================================
// TYPES
// ======================================================

type NotificationStatus =
  | "PENDING"
  | "COMPLETED"
  | "CANCELLED"
  | "REJECTED";

// ======================================================
// VALIDATION
// ======================================================

function validatePagination(page: number, limit: number) {
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new OvernightStayError(
      "Thông tin phân trang không hợp lệ",
      400
    );
  }
}

function validateStatus(
  status?: string
): NotificationStatus | undefined {
  if (!status) return undefined;

  const allowed: NotificationStatus[] = [
    "PENDING",
    "COMPLETED",
    "CANCELLED",
    "REJECTED",
  ];

  if (!allowed.includes(status as NotificationStatus)) {
    throw new OvernightStayError(
      "Trạng thái thông báo không hợp lệ",
      400
    );
  }

  return status as NotificationStatus;
}

function validateId(id: bigint) {
  if (id <= 0) {
    throw new OvernightStayError(
      "ID thông báo không hợp lệ",
      400
    );
  }
}

function validateLandlordId(landlordId: bigint) {
  if (landlordId <= 0) {
    throw new OvernightStayError(
      "Tài khoản chủ trọ không hợp lệ",
      401
    );
  }
}

function validateDateRange(
  checkIn: Date,
  checkOut: Date
) {
  if (
    Number.isNaN(checkIn.getTime()) ||
    Number.isNaN(checkOut.getTime()) ||
    checkOut <= checkIn
  ) {
    throw new OvernightStayError(
      "Thời gian rời đi phải sau thời gian đến",
      400
    );
  }
}

// ======================================================
// SERVICE
// ======================================================

export const overnightStayService = {
  // ====================================================
  // TENANT - CREATE
  // ====================================================

  async create(
    userId: bigint,
    input: CreateOvernightStayInput
  ) {
    validateOvernightStayInput(input);

    if (userId <= 0) {
      throw new OvernightStayError(
        "Tài khoản không hợp lệ",
        401
      );
    }

    const profile =
      await overnightStayRepository.findProfileByUserId(userId);

    if (!profile) {
      throw new OvernightStayError(
        "Không tìm thấy hồ sơ người thuê",
        404
      );
    }

    const contractId = BigInt(input.contract_id);

    // Kiểm tra hợp đồng có thuộc người thuê
    // và đang trong trạng thái hoạt động hay không.
    const contract =
      await overnightStayRepository.findActiveContract(
        contractId,
        profile.id
      );

    if (!contract) {
      throw new OvernightStayError(
        "Bạn không có quyền thông báo lưu trú cho hợp đồng này",
        403
      );
    }

    const checkIn = new Date(input.check_in_at);
    const checkOut = new Date(input.check_out_at);

    validateDateRange(checkIn, checkOut);

    return overnightStayRepository.create({
      contract_id: contract.id,
      reported_by_user_id: userId,

      guest_name: input.guest_name.trim(),

      guest_identity_number:
        input.guest_identity_number?.trim() || null,

      guest_phone:
        input.guest_phone?.trim() || null,

      guest_address:
        input.guest_address?.trim() || null,

      check_in_at: checkIn,
      check_out_at: checkOut,

      note: input.note?.trim() || null,

      notification_status: "PENDING",
    });
  },

  // ====================================================
  // TENANT - LIST
  // ====================================================

  async getMyList(
    userId: bigint,
    page = 1,
    limit = 10,
    rawStatus?: string
  ) {
    validatePagination(page, limit);

    if (userId <= 0) {
      throw new OvernightStayError(
        "Tài khoản không hợp lệ",
        401
      );
    }

    const status = validateStatus(rawStatus);

    const profile =
      await overnightStayRepository.findProfileByUserId(userId);

    if (!profile) {
      throw new OvernightStayError(
        "Không tìm thấy hồ sơ người thuê",
        404
      );
    }

    // Lấy tất cả hợp đồng đang thuê của người dùng.
    const activeTenantContracts =
      await overnightStayRepository.findActiveTenantRoomIds(
        profile.id
      );

    // Danh sách hợp đồng dùng cho Select ở giao diện.
    // Hiển thị số phòng nhưng giá trị thực tế là contract_id.
    const contracts = activeTenantContracts.map((item) => {
      const contract = item.rental_contracts;

      return {
        id: contract.id.toString(),
        contract_number: contract.contract_number,
        start_date: contract.start_date,
        end_date: contract.end_date,
        room_id: contract.room_id.toString(),
        room_number: contract.rooms?.room_number ?? null,
      };
    });

    // Lấy danh sách ID phòng đang thuê.
    const roomIds = [
      ...new Set(
        activeTenantContracts.map(
          (item) => item.rental_contracts.room_id
        )
      ),
    ];

    // Không có hợp đồng đang thuê.
    if (roomIds.length === 0) {
      return {
        contract: null,
        contracts: [],
        data: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 0,
        },
        statistics: {
          total: 0,
          pending: 0,
          completed: 0,
          cancelled: 0,
          rejected: 0,
        },
      };
    }

    const skip = (page - 1) * limit;

    // Lấy thông báo của tất cả người thuê trong các phòng
    // mà tài khoản hiện tại đang thuê.
    const [rows, total, statistics] = await Promise.all([
      overnightStayRepository.findManyByTenant(
        roomIds,
        skip,
        limit,
        status
      ),

      overnightStayRepository.countByTenant(
        roomIds,
        status
      ),

      overnightStayRepository.getTenantStatistics(
        roomIds
      ),
    ]);

    // Xác định người tạo thông báo.
    // is_owner chỉ dùng để điều khiển giao diện.
    // Quyền truy cập thực tế vẫn được kiểm tra ở Service.
    const data = rows.map((item) => ({
      ...item,
      is_owner: item.reported_by_user_id === userId,
    }));

    return {
      // Giữ contract để tương thích với nơi sử dụng cũ.
      contract: contracts[0] ?? null,

      // Danh sách toàn bộ hợp đồng đang thuê.
      contracts,

      // Danh sách thông báo của tất cả người trong phòng.
      data,

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },

      statistics,
    };
  },

  // ====================================================
  // TENANT - DETAIL
  // ====================================================

  async getMyDetail(
    userId: bigint,
    id: bigint
  ) {
    validateId(id);

    if (userId <= 0) {
      throw new OvernightStayError(
        "Tài khoản không hợp lệ",
        401
      );
    }

    const profile =
      await overnightStayRepository.findProfileByUserId(userId);

    if (!profile) {
      throw new OvernightStayError(
        "Không tìm thấy hồ sơ người thuê",
        404
      );
    }

    const contracts =
      await overnightStayRepository.findActiveTenantRoomIds(
        profile.id
      );

    const roomIds = [
      ...new Set(
        contracts.map(
          (item) => item.rental_contracts.room_id
        )
      ),
    ];

    if (roomIds.length === 0) {
      throw new OvernightStayError(
        "Không tìm thấy thông báo lưu trú",
        404
      );
    }

    const record =
      await overnightStayRepository.findByRoomIds(
        id,
        roomIds
      );

    // Chỉ người tạo thông báo mới được xem chi tiết.
    // Người ở cùng chỉ nhìn thấy thông báo trong danh sách.
    if (
      !record ||
      record.reported_by_user_id !== userId
    ) {
      throw new OvernightStayError(
        "Không tìm thấy thông báo lưu trú",
        404
      );
    }

    return {
      ...record,
      is_owner: true,
    };
  },

  // ====================================================
  // TENANT - UPDATE
  // ====================================================

  async update(
    userId: bigint,
    id: bigint,
    input: UpdateOvernightStayInput
  ) {
    validateId(id);
    validateOvernightStayInput(input);

    // getMyDetail đồng thời kiểm tra quyền sở hữu.
    const record = await this.getMyDetail(userId, id);

    if (record.notification_status !== "PENDING") {
      throw new OvernightStayError(
        "Chỉ được chỉnh sửa thông báo khi chủ trọ chưa xử lý",
        400
      );
    }

    const checkIn = new Date(input.check_in_at);
    const checkOut = new Date(input.check_out_at);

    validateDateRange(checkIn, checkOut);

    const updated =
      await overnightStayRepository.updateIfPending(
        id,
        userId,
        {
          guest_name: input.guest_name.trim(),

          guest_identity_number:
            input.guest_identity_number?.trim() || null,

          guest_phone:
            input.guest_phone?.trim() || null,

          guest_address:
            input.guest_address?.trim() || null,

          check_in_at: checkIn,
          check_out_at: checkOut,

          note: input.note?.trim() || null,
        }
      );

    if (!updated) {
      throw new OvernightStayError(
        "Thông báo đã được chủ trọ xử lý, không thể chỉnh sửa",
        409
      );
    }

    return updated;
  },

  // ====================================================
  // TENANT - WITHDRAW PENDING
  // ====================================================

  async withdraw(
    userId: bigint,
    id: bigint
  ) {
    validateId(id);

    // Chỉ người tạo mới có thể thu hồi.
    const record = await this.getMyDetail(userId, id);

    if (record.notification_status !== "PENDING") {
      throw new OvernightStayError(
        "Chỉ được thu hồi thông báo khi đang chờ chủ trọ xử lý",
        400
      );
    }

    const deleted =
      await overnightStayRepository.deleteIfPending(
        id,
        userId
      );

    if (!deleted) {
      throw new OvernightStayError(
        "Thông báo đã được xử lý, không thể thu hồi",
        409
      );
    }

    return {
      id: id.toString(),
      deleted: true,
    };
  },

  // ====================================================
  // TENANT - CANCEL COMPLETED
  // ====================================================

  async cancel(
    userId: bigint,
    id: bigint
  ) {
    validateId(id);

    // Chỉ người tạo mới có thể hủy.
    const record = await this.getMyDetail(userId, id);

    if (record.notification_status !== "COMPLETED") {
      throw new OvernightStayError(
        "Chỉ được hủy thông báo đã được chủ trọ xác nhận",
        400
      );
    }

    const cancelled =
      await overnightStayRepository.cancelIfCompleted(
        id,
        userId
      );

    if (!cancelled) {
      throw new OvernightStayError(
        "Không thể hủy thông báo, trạng thái đã thay đổi",
        409
      );
    }

    return cancelled;
  },

  // ====================================================
  // LANDLORD - LIST
  // ====================================================

  async getLandlordList(
    page = 1,
    limit = 10,
    rawStatus?: string
  ) {
    validatePagination(page, limit);

    const status = validateStatus(rawStatus);

    const skip = (page - 1) * limit;

    const [data, total, statistics] = await Promise.all([
      overnightStayRepository.findManyForLandlord(
        skip,
        limit,
        status
      ),

      overnightStayRepository.countForLandlord(
        status
      ),

      overnightStayRepository.getLandlordStatistics(),
    ]);

    return {
      data,

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },

      statistics,
    };
  },

  // ====================================================
  // LANDLORD - DETAIL
  // ====================================================

  async getLandlordDetail(id: bigint) {
    validateId(id);

    const record =
      await overnightStayRepository.findById(id);

    if (!record) {
      throw new OvernightStayError(
        "Không tìm thấy thông báo lưu trú",
        404
      );
    }

    return record;
  },

  // ====================================================
  // LANDLORD - COMPLETE NOTIFICATION
  // ====================================================

  async completeNotification(
    id: bigint,
    landlordId: bigint
  ) {
    validateId(id);
    validateLandlordId(landlordId);

    const record = await this.getLandlordDetail(id);

    if (record.notification_status !== "PENDING") {
      throw new OvernightStayError(
        "Thông báo này đã được xử lý trước đó",
        400
      );
    }

    const completed =
      await overnightStayRepository.completeIfPending(
        id,
        landlordId
      );

    if (!completed) {
      throw new OvernightStayError(
        "Thông báo đã được xử lý trước đó",
        409
      );
    }

    return completed;
  },

  // ====================================================
  // LANDLORD - REJECT NOTIFICATION
  // ====================================================

  async rejectNotification(
    id: bigint,
    landlordId: bigint,
    rejectionReason: string
  ) {
    validateId(id);
    validateLandlordId(landlordId);

    if (
      typeof rejectionReason !== "string" ||
      !rejectionReason.trim()
    ) {
      throw new OvernightStayError(
        "Vui lòng nhập lý do từ chối",
        400
      );
    }

    const normalizedReason = rejectionReason.trim();

    if (normalizedReason.length > 1000) {
      throw new OvernightStayError(
        "Lý do từ chối không được vượt quá 1000 ký tự",
        400
      );
    }

    const record = await this.getLandlordDetail(id);

    if (record.notification_status !== "PENDING") {
      throw new OvernightStayError(
        "Thông báo này đã được xử lý trước đó",
        400
      );
    }

    const rejected =
      await overnightStayRepository.rejectIfPending(
        id,
        landlordId,
        normalizedReason
      );

    if (!rejected) {
      throw new OvernightStayError(
        "Thông báo đã được xử lý trước đó",
        409
      );
    }

    return rejected;
  },
};
