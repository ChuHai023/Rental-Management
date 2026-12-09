
import { auth } from "@/auth";
import {
  assetIncidentService,
  AssetIncidentError,
} from "@/lib/api/services/asset-incidents/asset-incident.service";
import {
  apiErrorResponse,
  apiSuccessResponse,
  serverErrorResponse,
} from "@/lib/utils/api-error";
import { parseId } from "@/lib/utils/function";
import { NextRequest } from "next/server";

type Context = {
  params: Promise<{ id: string }>;
};

// PATCH - Cập nhật báo cáo sự cố khi chưa được xét duyệt
export async function PATCH(
  request: NextRequest,
  { params }: Context
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập", 401);
    }

    const { id } = await params;
    const incidentId = parseId(id);

    if (incidentId === null || incidentId <= 0) {
      return apiErrorResponse("ID báo cáo không hợp lệ", 400);
    }

    const body = await request.json();

    const result = await assetIncidentService.updateTenantIncident(
      session.user,
      incidentId,
      body
    );

    return apiSuccessResponse(
      "Cập nhật báo cáo sự cố thành công",
      result,
      200
    );
  } catch (error) {
    if (error instanceof AssetIncidentError) {
      return apiErrorResponse(error.message, error.status);
    }

    if (error instanceof SyntaxError) {
      return apiErrorResponse("Dữ liệu gửi lên không hợp lệ", 400);
    }

    console.error("PATCH tenant incident error:", error);
    return serverErrorResponse();
  }
}

// DELETE - Thu hồi báo cáo sự cố khi chưa được xét duyệt
export async function DELETE(
  request: NextRequest,
  { params }: Context
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập", 401);
    }

    const { id } = await params;
    const incidentId = parseId(id);

    if (incidentId === null || incidentId <= 0) {
      return apiErrorResponse("ID báo cáo không hợp lệ", 400);
    }

    const result = await assetIncidentService.deleteTenantIncident(
      session.user,
      incidentId
    );

    return apiSuccessResponse(
      "Thu hồi báo cáo sự cố thành công",
      result,
      200
    );
  } catch (error) {
    if (error instanceof AssetIncidentError) {
      return apiErrorResponse(error.message, error.status);
    }

    console.error("DELETE tenant incident error:", error);
    return serverErrorResponse();
  }
}
