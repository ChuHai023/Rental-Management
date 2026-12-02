
import { auth } from "@/auth";
import { profileService } from "@/lib/api/services/profiles/profile.service";
import {
  apiErrorResponse,
  apiSuccessResponse,
  serverErrorResponse,
} from "@/lib/utils/api-error";
import { parseId } from "@/lib/utils/function";
import { NextRequest } from "next/server";

export async function GET(_req: NextRequest) {
  try {
    // 1. Lấy session
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập!", 401);
    }

    // 2. Lấy ID và loại tài khoản từ session
    const accountId = parseId(session.user.id);
    const accountType = session.user.accountType;

    if (accountId === null) {
      return apiErrorResponse("ID tài khoản không hợp lệ!", 400);
    }

    if (
      accountType !== "ADMIN" &&
      accountType !== "TENANT"
    ) {
      return apiErrorResponse("Loại tài khoản không hợp lệ!", 403);
    }

    // 3. Tìm profile theo loại tài khoản
    const profile =
      accountType === "ADMIN"
        ? await profileService.getByAdminId(accountId)
        : await profileService.getByUserId(accountId);

    return apiSuccessResponse(
      "Lấy thông tin cá nhân thành công!",
      profile,
      200,
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "PROFILE_NOT_FOUND"
    ) {
      return apiErrorResponse("Không tìm thấy hồ sơ cá nhân!", 404);
    }

    return serverErrorResponse();
  }
}
