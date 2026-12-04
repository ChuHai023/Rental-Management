
// import { auth } from "@/auth";
// import { meterReadingService } from "@/lib/api/services/meter_readings/meter_reading.services";
// import {
//   apiErrorResponse,
//   apiSuccessResponse,
// } from "@/lib/utils/api-error";
// import { parseId } from "@/lib/utils/function";
// import { NextRequest } from "next/server";

// interface RouteParams {
//   params: Promise<{
//     id: string;
//   }>;
// }

// type UpdateStatusBody = {
//   status: "APPROVED" | "REJECTED";
//   note?: string;
// };

 
// // GET: LẤY CHI TIẾT BÁO CÁO
 

// export async function GET(
//   request: NextRequest,
//   { params }: RouteParams
// ) {
//   try {
//     // 1. Xác thực
//     const session = await auth();

//     if (!session?.user?.id) {
//       return apiErrorResponse("Xác thực thất bại!", 401);
//     }

//     // 2. Kiểm tra quyền quản trị viên
//     if (session.user.role !== "LANDLORD") {
//       return apiErrorResponse(
//         "Bạn không có quyền thực hiện thao tác này!",
//         403
//       );
//     }

//     // 3. Kiểm tra ID
//     const { id } = await params;
//     const readingId = parseId(id);

//     if (readingId === null) {
//       return apiErrorResponse("ID báo cáo không hợp lệ!", 400);
//     }

//     // 4. Lấy chi tiết
//     const meterReading =
//       await meterReadingService.getById(readingId);

//     return apiSuccessResponse(
//       "Lấy chi tiết chỉ số thành công!",
//       meterReading,
//       200
//     );
//   } catch (error) {
//     console.error("GET meter reading error:", error);

//     if (
//       error instanceof Error &&
//       error.message === "METER_READING_NOT_FOUND"
//     ) {
//       return apiErrorResponse(
//         "Không tìm thấy bản ghi chỉ số!",
//         404
//       );
//     }

//     return apiErrorResponse(
//       "Đã xảy ra lỗi máy chủ!",
//       500
//     );
//   }
// }

 
// // PATCH: DUYỆT / TỪ CHỐI BÁO CÁO
 

// export async function PATCH(
//   request: NextRequest,
//   { params }: RouteParams
// ) {
//   try {
//     // 1. Xác thực
//     const session = await auth();

//     if (!session?.user?.id) {
//       return apiErrorResponse("Xác thực thất bại!", 401);
//     }

//     // 2. Kiểm tra quyền quản trị viên
//     if (session.user.role !== "LANDLORD") {
//       return apiErrorResponse(
//         "Bạn không có quyền thực hiện thao tác này!",
//         403
//       );
//     }

//     // 3. Lấy ID quản trị viên từ session
//     const adminId = parseId(session.user.id);

//     if (adminId === null) {
//       return apiErrorResponse(
//         "ID quản trị viên không hợp lệ!",
//         400
//       );
//     }

//     // 4. Lấy và kiểm tra ID báo cáo
//     const { id } = await params;
//     const readingId = parseId(id);

//     if (readingId === null) {
//       return apiErrorResponse(
//         "ID báo cáo không hợp lệ!",
//         400
//       );
//     }

//     // 5. Lấy dữ liệu request
//     const body = (await request.json()) as UpdateStatusBody;

//     if (
//       !["APPROVED", "REJECTED"].includes(body.status)
//     ) {
//       return apiErrorResponse(
//         "Trạng thái cập nhật không hợp lệ!",
//         400
//       );
//     }

//     // 6. Kiểm tra lý do từ chối
//     if (
//       body.status === "REJECTED" &&
//       (!body.note || !body.note.trim())
//     ) {
//       return apiErrorResponse(
//         "Vui lòng nhập lý do từ chối!",
//         400
//       );
//     }

//     // 7. Gọi service
//     // Truyền adminId để lưu người xử lý báo cáo
//     const result = await meterReadingService.updateStatus(
//       readingId,
//       adminId,
//       body.status,
//       body.note
//     );

//     // 8. Trả kết quả
//     return apiSuccessResponse(
//       body.status === "APPROVED"
//         ? "Chấp nhận báo cáo thành công!"
//         : "Từ chối báo cáo thành công!",
//       result,
//       200
//     );
//   } catch (error) {
//     console.error("PATCH meter reading error:", error);

//     if (error instanceof Error) {
//       switch (error.message) {
//         case "ADMIN_NOT_FOUND":
//           return apiErrorResponse(
//             "Không tìm thấy tài khoản quản trị viên!",
//             404
//           );

//         case "ADMIN_INACTIVE":
//           return apiErrorResponse(
//             "Tài khoản quản trị viên đã bị khóa!",
//             403
//           );

//         case "FORBIDDEN":
//           return apiErrorResponse(
//             "Bạn không có quyền thực hiện thao tác này!",
//             403
//           );

//         case "METER_READING_NOT_FOUND":
//           return apiErrorResponse(
//             "Không tìm thấy báo cáo chỉ số!",
//             404
//           );

//         case "METER_READING_ALREADY_PROCESSED":
//           return apiErrorResponse(
//             "Báo cáo này đã được xử lý trước đó!",
//             409
//           );

//         case "REJECTION_REASON_REQUIRED":
//           return apiErrorResponse(
//             "Vui lòng nhập lý do từ chối!",
//             400
//           );

//         case "SERVER_ERROR":
//           return apiErrorResponse(
//             "Đã xảy ra lỗi máy chủ!",
//             500
//           );
//       }
//     }

//     return apiErrorResponse(
//       "Đã xảy ra lỗi máy chủ!",
//       500
//     );
//   }
// }



import { auth } from "@/auth";
import { meterReadingService } from "@/lib/api/services/meter_readings/meter_reading.services";
import {
  apiErrorResponse,
  apiSuccessResponse,
} from "@/lib/utils/api-error";
import { parseId } from "@/lib/utils/function";
import { NextRequest } from "next/server";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

type UpdateStatusBody = {
  status: "APPROVED" | "REJECTED";
  note?: string;
};

// =====================================
// GET: LẤY CHI TIẾT BÁO CÁO
// =====================================

export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    // 1. Xác thực
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Xác thực thất bại!", 401);
    }

    // 2. Kiểm tra quyền quản trị viên
    if (
      session.user.accountType !== "ADMIN" ||
      session.user.role !== "LANDLORD"
    ) {
      return apiErrorResponse(
        "Bạn không có quyền thực hiện thao tác này!",
        403
      );
    }

    // 3. Kiểm tra ID
    const { id } = await params;
    const readingId = parseId(id);

    if (readingId === null) {
      return apiErrorResponse("ID báo cáo không hợp lệ!", 400);
    }

    // 4. Lấy chi tiết
    const meterReading =
      await meterReadingService.getById(readingId);

    return apiSuccessResponse(
      "Lấy chi tiết chỉ số thành công!",
      meterReading,
      200
    );
  } catch (error) {
    console.error("GET meter reading error:", error);

    if (
      error instanceof Error &&
      error.message === "METER_READING_NOT_FOUND"
    ) {
      return apiErrorResponse(
        "Không tìm thấy bản ghi chỉ số!",
        404
      );
    }

    return apiErrorResponse("Đã xảy ra lỗi máy chủ!", 500);
  }
}

// =====================================
// PATCH: DUYỆT / TỪ CHỐI BÁO CÁO
// =====================================

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    // 1. Xác thực
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Xác thực thất bại!", 401);
    }

    // 2. Kiểm tra quyền quản trị viên
    if (
      session.user.accountType !== "ADMIN" ||
      session.user.role !== "LANDLORD"
    ) {
      return apiErrorResponse(
        "Bạn không có quyền thực hiện thao tác này!",
        403
      );
    }

    // 3. Lấy ID quản trị viên từ session
    const adminId = parseId(session.user.id);

    if (adminId === null) {
      return apiErrorResponse(
        "ID quản trị viên không hợp lệ!",
        400
      );
    }

    // 4. Lấy và kiểm tra ID báo cáo
    const { id } = await params;
    const readingId = parseId(id);

    if (readingId === null) {
      return apiErrorResponse(
        "ID báo cáo không hợp lệ!",
        400
      );
    }

    // 5. Lấy dữ liệu request
    const body = (await request.json()) as UpdateStatusBody;

    if (
      !["APPROVED", "REJECTED"].includes(body.status)
    ) {
      return apiErrorResponse(
        "Trạng thái cập nhật không hợp lệ!",
        400
      );
    }

    // 6. Kiểm tra lý do từ chối
    if (
      body.status === "REJECTED" &&
      (!body.note || !body.note.trim())
    ) {
      return apiErrorResponse(
        "Vui lòng nhập lý do từ chối!",
        400
      );
    }

    // 7. Gọi service
    const result = await meterReadingService.updateStatus(
      readingId,
      adminId,
      body.status,
      body.note
    );

    // 8. Trả kết quả
    return apiSuccessResponse(
      body.status === "APPROVED"
        ? "Chấp nhận báo cáo thành công!"
        : "Từ chối báo cáo thành công!",
      result,
      200
    );
  } catch (error) {
    console.error("PATCH meter reading error:", error);

    if (error instanceof Error) {
      switch (error.message) {
        case "ADMIN_NOT_FOUND":
          return apiErrorResponse(
            "Không tìm thấy tài khoản quản trị viên!",
            404
          );

        case "ADMIN_INACTIVE":
          return apiErrorResponse(
            "Tài khoản quản trị viên đã bị khóa!",
            403
          );

        case "FORBIDDEN":
          return apiErrorResponse(
            "Bạn không có quyền thực hiện thao tác này!",
            403
          );

        case "METER_READING_NOT_FOUND":
          return apiErrorResponse(
            "Không tìm thấy báo cáo chỉ số!",
            404
          );

        case "METER_READING_ALREADY_PROCESSED":
          return apiErrorResponse(
            "Báo cáo này đã được xử lý trước đó!",
            409
          );

        case "REJECTION_REASON_REQUIRED":
          return apiErrorResponse(
            "Vui lòng nhập lý do từ chối!",
            400
          );

        case "SERVER_ERROR":
          return apiErrorResponse(
            "Đã xảy ra lỗi máy chủ!",
            500
          );
      }
    }

    return apiErrorResponse("Đã xảy ra lỗi máy chủ!", 500);
  }
}

// =====================================
// DELETE: XÓA CHỈ SỐ DO QUẢN TRỊ VIÊN TẠO
// =====================================

export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    // 1. Xác thực
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Xác thực thất bại!", 401);
    }

    // 2. Kiểm tra quyền quản trị viên
    if (
      session.user.accountType !== "ADMIN" ||
      session.user.role !== "LANDLORD"
    ) {
      return apiErrorResponse(
        "Bạn không có quyền xóa báo cáo chỉ số!",
        403
      );
    }

    // 3. Lấy ID quản trị viên
    const adminId = parseId(session.user.id);

    if (adminId === null) {
      return apiErrorResponse(
        "ID quản trị viên không hợp lệ!",
        400
      );
    }

    // 4. Lấy ID bản ghi
    const { id } = await params;
    const readingId = parseId(id);

    if (readingId === null) {
      return apiErrorResponse(
        "ID báo cáo không hợp lệ!",
        400
      );
    }

    // 5. Gọi service xóa
    const result = await meterReadingService.deleteAdminCreated(
      readingId,
      adminId
    );

    // 6. Trả kết quả
    return apiSuccessResponse(
      "Xóa chỉ số do quản trị viên nhập thành công!",
      result,
      200
    );
  } catch (error) {
    console.error("DELETE meter reading error:", error);

    if (error instanceof Error) {
      switch (error.message) {
        case "ADMIN_NOT_FOUND":
          return apiErrorResponse(
            "Không tìm thấy tài khoản quản trị viên!",
            404
          );

        case "ADMIN_INACTIVE":
          return apiErrorResponse(
            "Tài khoản quản trị viên đã bị khóa!",
            403
          );

        case "FORBIDDEN":
          return apiErrorResponse(
            "Bạn không có quyền thực hiện thao tác này!",
            403
          );

        case "METER_READING_NOT_FOUND_OR_NOT_ADMIN_CREATED":
          return apiErrorResponse(
            "Không tìm thấy bản ghi hoặc đây không phải chỉ số do quản trị viên nhập!",
            404
          );

        case "METER_READING_USED_IN_INVOICE":
          return apiErrorResponse(
            "Không thể xóa chỉ số đã được sử dụng trong hóa đơn!",
            409
          );

        case "SERVER_ERROR":
          return apiErrorResponse(
            "Đã xảy ra lỗi máy chủ!",
            500
          );
      }
    }

    return apiErrorResponse("Đã xảy ra lỗi máy chủ!", 500);
  }
}
