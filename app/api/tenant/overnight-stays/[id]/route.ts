
import { NextRequest } from "next/server";
import { auth } from "@/auth";
import { overnightStayService } from "@/lib/api/services/overnight-stay/overnight-stay.service";
import {
  apiErrorResponse,
  apiSuccessResponse,
  errorResponse,
  serverErrorResponse,
} from "@/lib/utils/api-error";

type Context = {
  params: Promise<{ id: string }>;
};


// GET - DETAIL


export async function GET(
  request: NextRequest,
  { params }: Context
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập", 401);
    }

    if (session.user.role !== "TENANT") {
      return apiErrorResponse("Không có quyền truy cập", 403);
    }

    const { id } = await params;

    if (!/^\d+$/.test(id) || BigInt(id) <= 0) {
      return apiErrorResponse("ID không hợp lệ", 400);
    }

    const data = await overnightStayService.getMyDetail(
      BigInt(session.user.id),
      BigInt(id)
    );

    return apiSuccessResponse(
      "Lấy chi tiết thông báo thành công",
      data,
      200
    );
  } catch (error) {
    return serverErrorResponse();
  }
}


// PATCH - UPDATE


export async function PATCH(
  request: NextRequest,
  { params }: Context
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập", 401);
    }

    if (session.user.role !== "TENANT") {
      return apiErrorResponse("Không có quyền truy cập", 403);
    }

    const { id } = await params;

    if (!/^\d+$/.test(id) || BigInt(id) <= 0) {
      return apiErrorResponse("ID không hợp lệ", 400);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return apiErrorResponse("Dữ liệu gửi lên không hợp lệ", 400);
    }

    const data = await overnightStayService.update(
      BigInt(session.user.id),
      BigInt(id),
      body
    );

    return apiSuccessResponse(
      "Cập nhật thông báo lưu trú thành công",
      data,
      200
    );
  } catch (error) {
    return errorResponse(error);
  }
}


// DELETE - WITHDRAW / CANCEL


export async function DELETE(
  request: NextRequest,
  { params }: Context
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập", 401);
    }

    if (session.user.role !== "TENANT") {
      return apiErrorResponse("Không có quyền truy cập", 403);
    }

    const { id } = await params;

    if (!/^\d+$/.test(id) || BigInt(id) <= 0) {
      return apiErrorResponse("ID không hợp lệ", 400);
    }

    const userId = BigInt(session.user.id);
    const overnightStayId = BigInt(id);

    // Lấy thông tin để xác định hành động theo trạng thái
    const record = await overnightStayService.getMyDetail(
      userId,
      overnightStayId
    );

    let data;
    let message: string;

    if (record.notification_status === "PENDING") {
      // Thu hồi: xóa bản ghi khỏi database
      data = await overnightStayService.withdraw(
        userId,
        overnightStayId
      );

      message = "Thu hồi thông báo lưu trú thành công";
    } else if (record.notification_status === "COMPLETED") {
      // Hủy: chuyển COMPLETED -> CANCELLED
      data = await overnightStayService.cancel(
        userId,
        overnightStayId
      );

      message = "Hủy thông báo lưu trú thành công";
    } else {
      return apiErrorResponse(
        "Không thể thu hồi hoặc hủy thông báo ở trạng thái hiện tại",
        400
      );
    }

    return apiSuccessResponse(message, data, 200);
  } catch (error) {
    return errorResponse(error);
  }
}
