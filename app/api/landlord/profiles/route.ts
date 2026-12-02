
import { auth } from "@/auth";
import { ProfileWithUser } from "@/lib/api/repositories/profiles/profiles.repository";
import { profileService } from "@/lib/api/services/profiles/profile.service";
import type {
  ApiResponse,
  PaginationResult,
} from "@/lib/types/api.type";
import {
  apiErrorResponse,
  apiSuccessResponse,
  serverErrorResponse,
} from "@/lib/utils/api-error";
import { serializeBigInt } from "@/lib/utils/serialize";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  try {
    // 1. Xác thực
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập!", 401);
    }

    // 2. Kiểm tra quyền quản trị viên
    if (
      session.user.accountType !== "ADMIN" ||
      session.user.role !== "LANDLORD"
    ) {
      return apiErrorResponse(
        "Bạn không có quyền xem danh sách hồ sơ!",
        403
      );
    }

    // 3. Lấy query parameters
    const { searchParams } = new URL(req.url);

    const pageParam = Number(searchParams.get("page"));
    const limitParam = Number(searchParams.get("limit"));
    const keyword = searchParams.get("keyword") || undefined;
    const accountType = searchParams.get("accountType");

    // 4. Kiểm tra loại tài khoản
    if (
      accountType !== "TENANT" &&
      accountType !== "ADMIN"
    ) {
      return apiErrorResponse(
        "Loại tài khoản không hợp lệ!",
        400
      );
    }

    // 5. Chuẩn hóa phân trang
    const page =
      Number.isInteger(pageParam) && pageParam > 0
        ? pageParam
        : 1;

    const limit =
      Number.isInteger(limitParam) && limitParam > 0
        ? Math.min(limitParam, 100)
        : 10;

    // 6. Lấy danh sách theo loại tài khoản
    const result = await profileService.getProfile({
      page,
      limit,
      keyword,
      accountType,
    });

    // 7. Trả kết quả
    return NextResponse.json<
      ApiResponse<PaginationResult<ProfileWithUser>>
    >(
      {
        success: true,
        message:
          accountType === "TENANT"
            ? "Lấy danh sách người thuê thành công"
            : "Lấy danh sách quản trị viên thành công",
        data: serializeBigInt(result),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/landlord/profiles error:", error);
    return serverErrorResponse();
  }
}

// =====================================
// POST: TẠO HỒ SƠ NGƯỜI THUÊ
// =====================================

export async function POST(req: NextRequest) {
  try {
    // 1. Xác thực
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập!", 401);
    }

    if (
      session.user.accountType !== "ADMIN" ||
      session.user.role !== "LANDLORD"
    ) {
      return apiErrorResponse(
        "Bạn không có quyền tạo hồ sơ người thuê!",
        403
      );
    }

    // 2. Lấy dữ liệu request
    const body = await req.json();

    if (!body?.profile || !body?.user) {
      return apiErrorResponse(
        "Vui lòng cung cấp thông tin tài khoản và hồ sơ người thuê.",
        400
      );
    }

    // 3. Chuẩn hóa ngày sinh
    const rawDate = body.profile.date_of_birth;
    let dateOfBirth: Date | null = null;

    if (
      rawDate !== null &&
      rawDate !== undefined &&
      rawDate !== ""
    ) {
      if (
        typeof rawDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ) {
        return apiErrorResponse(
          "Ngày sinh không hợp lệ.",
          400
        );
      }

      const [year, month, day] = rawDate
        .split("-")
        .map(Number);

      const parsedDate = new Date(
        Date.UTC(year, month - 1, day)
      );

      if (
        parsedDate.getUTCFullYear() !== year ||
        parsedDate.getUTCMonth() !== month - 1 ||
        parsedDate.getUTCDate() !== day
      ) {
        return apiErrorResponse(
          "Ngày sinh không hợp lệ.",
          400
        );
      }

      dateOfBirth = parsedDate;
    }

    // 4. Chuẩn hóa dữ liệu hồ sơ
    const profileData = {
      ...body.profile,
      date_of_birth: dateOfBirth,
    };

    // 5. Tạo người thuê
    const result = await profileService.createProfile(
      profileData,
      body.user
    );

    // 6. Trả kết quả
    return apiSuccessResponse(
      "Tạo mới người thuê thành công.",
      serializeBigInt(result),
      201
    );
  } catch (error) {
    console.error(
      "POST /api/landlord/profiles error:",
      error
    );

    if (error instanceof Error) {
      switch (error.message) {
        case "PROFILE_EXISTS":
          return apiErrorResponse(
            "Thông tin hồ sơ đã tồn tại.",
            409
          );

        case "USER_EXISTS":
          return apiErrorResponse(
            "Email tài khoản đã được sử dụng.",
            409
          );

        case "INVALID_RELATION":
          return apiErrorResponse(
            "Dữ liệu liên kết không hợp lệ.",
            400
          );
      }
    }

    return serverErrorResponse();
  }
}
