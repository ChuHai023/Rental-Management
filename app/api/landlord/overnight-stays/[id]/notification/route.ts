
import { NextRequest } from "next/server";
import { auth } from "@/auth";
import { overnightStayService } from "@/lib/api/services/overnight-stay/overnight-stay.service";
import {
  apiSuccessResponse,
  errorResponse,
} from "@/lib/utils/api-error";

type Context = {
  params: Promise<{ id: string }>;
};

type NotificationAction = "COMPLETE" | "REJECT";

type RequestBody = {
  action: NotificationAction;
  rejection_reason?: string;
};

export async function PATCH(
  request: NextRequest,
  { params }: Context
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json(
        {
          success: false,
          message: "Vui lòng đăng nhập",
        },
        { status: 401 }
      );
    }

    if (session.user.role !== "LANDLORD") {
      return Response.json(
        {
          success: false,
          message: "Không có quyền truy cập",
        },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!/^\d+$/.test(id) || BigInt(id) <= 0) {
      return Response.json(
        {
          success: false,
          message: "ID không hợp lệ",
        },
        { status: 400 }
      );
    }

    let body: RequestBody;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        {
          success: false,
          message: "Dữ liệu gửi lên không hợp lệ",
        },
        { status: 400 }
      );
    }

    const { action, rejection_reason } = body;

    const overnightStayId = BigInt(id);
    const landlordId = BigInt(session.user.id);

    let data;
    let message: string;

    if (action === "COMPLETE") {
      data = await overnightStayService.completeNotification(
        overnightStayId,
        landlordId
      );

      message = "Đã xác nhận khai báo lưu trú";
    } else if (action === "REJECT") {
      data = await overnightStayService.rejectNotification(
        overnightStayId,
        landlordId,
        rejection_reason ?? ""
      );

      message = "Đã từ chối khai báo lưu trú";
    } else {
      return Response.json(
        {
          success: false,
          message: "Thao tác không hợp lệ",
        },
        { status: 400 }
      );
    }

    return apiSuccessResponse(message, data, 200);
  } catch (error) {
    return errorResponse(error);
  }
}
