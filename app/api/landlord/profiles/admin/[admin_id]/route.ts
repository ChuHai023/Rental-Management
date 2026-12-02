
import type { Prisma } from "@/generated/prisma/client";
import { profileService } from "@/lib/api/services/profiles/profile.service";
import {
  apiErrorResponse,
  apiSuccessResponse,
  serverErrorResponse,
} from "@/lib/utils/api-error";
import { parseId } from "@/lib/utils/function";
import { serializeBigInt } from "@/lib/utils/serialize";
import type { NextRequest } from "next/server";

export type adminIdRouteContext = {
  params: Promise<{ admin_id: string }>;
};

export async function PATCH(
  req: NextRequest,
  { params }: adminIdRouteContext,
) {
  try {
    const { admin_id } = await params;
    const adminId = parseId(admin_id);

    if (adminId === null) {
      return apiErrorResponse("Vui lòng truyền admin_id hợp lệ", 400);
    }

    const body: { status?: string } = await req.json();

    if (!body.status || !["ACTIVE", "LOCKED"].includes(body.status)) {
      return apiErrorResponse(
        "Trạng thái chỉ được phép là ACTIVE hoặc LOCKED",
        400,
      );
    }

    const adminData: Prisma.adminsUpdateInput = {
      status: body.status as Prisma.adminsUpdateInput["status"],
    };

    const admin = await profileService.updateAdmin(adminId, adminData);

    return apiSuccessResponse(
      body.status === "LOCKED"
        ? "Khóa tài khoản quản trị viên thành công"
        : "Mở khóa tài khoản quản trị viên thành công",
      serializeBigInt(admin),
      200,
    );
  } catch (error) {
    if (error instanceof Error && error.message === "ADMIN_NOT_FOUND") {
      return apiErrorResponse("Không tìm thấy tài khoản quản trị viên", 404);
    }

    if (error instanceof Error && error.message === "ADMIN_EXISTS") {
      return apiErrorResponse("Email quản trị viên đã tồn tại", 409);
    }

    console.error("PATCH ADMIN STATUS ERROR:", error);
    return serverErrorResponse();
  }
}
