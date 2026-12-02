import { auth } from "@/auth";
import { tenantMeterReadingService } from "@/lib/api/services/tenant/tenant_meter_reading.services";
import { apiErrorResponse, apiSuccessResponse } from "@/lib/utils/api-error";
import { parseId } from "@/lib/utils/function";

// DELETE: Thu hồi báo cáo đang chờ duyệt
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 1. Xác thực
    const session = await auth();

    if (!session?.user.id) {
      return apiErrorResponse("Xác thực thất bại!", 401);
    }

    // 2. Parse userId
    const userId = parseId(session.user.id);

    if (!userId) {
      return apiErrorResponse("UserId không hợp lệ!", 401);
    }

    // 3. Lấy và kiểm tra readingId
    const { id } = await params;
    const readingId = parseId(id);

    if (!readingId) {
      return apiErrorResponse("ID báo cáo không hợp lệ!", 400);
    }

    // 4. Gọi Service
    await tenantMeterReadingService.withdrawMeterReading(
      userId,
      readingId
    );

    return apiSuccessResponse(
      "Thu hồi báo cáo thành công",
      null,
      200
    );
  } catch (error) {
    console.error("DELETE /api/tenant/meter_readings/[id]:", error);

    if (error instanceof Error) {
      const errorMap: Record<
        string,
        { message: string; status: number }
      > = {
        USER_NOT_FOUND: {
          message: "Không tìm thấy tài khoản",
          status: 404,
        },
        USER_INACTIVE: {
          message: "Tài khoản hiện không hoạt động",
          status: 403,
        },
        FORBIDDEN: {
          message: "Bạn không có quyền thực hiện thao tác này",
          status: 403,
        },
        PROFILE_NOT_FOUND: {
          message: "Không tìm thấy hồ sơ người thuê",
          status: 404,
        },
        ACTIVE_CONTRACT_NOT_FOUND: {
          message: "Bạn hiện không có hợp đồng thuê đang hoạt động",
          status: 404,
        },
        READING_NOT_WITHDRAWABLE: {
          message:
            "Báo cáo không tồn tại, không thuộc quyền của bạn hoặc đã được xử lý",
          status: 400,
        },
      };

      const mappedError = errorMap[error.message];

      if (mappedError) {
        return apiErrorResponse(
          mappedError.message,
          mappedError.status
        );
      }
    }

    return apiErrorResponse("Đã xảy ra lỗi hệ thống", 500);
  }
}