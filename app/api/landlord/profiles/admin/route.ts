
import { auth } from "@/auth";
import { Prisma } from "@/generated/prisma/client";
import { profileService } from "@/lib/api/services/profiles/profile.service";
import { NextRequest, NextResponse } from "next/server";

type AdminProfileBody = {
  user?: {
    email?: string;
  };
  profile?: {
    full_name?: string;
    phone?: string;
    identity_number?: string | null;
    date_of_birth?: string | null;
    province_code?: string | null;
    ward_code?: string | null;
    address_detail?: string | null;
  };
};

function optionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseDateOfBirth(value: unknown): Date | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("INVALID_DATE_OF_BIRTH");
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("INVALID_DATE_OF_BIRTH");
  }

  return date;
}

export async function POST(request: NextRequest) {
  try {
    // 1. Kiểm tra đăng nhập và quyền quản trị viên.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Vui lòng đăng nhập." },
        { status: 401 },
      );
    }

    if (
      session.user.accountType !== "ADMIN" ||
      session.user.role !== "LANDLORD"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Bạn không có quyền thực hiện thao tác này.",
        },
        { status: 403 },
      );
    }

    // 2. Đọc dữ liệu đầu vào.
    const body = (await request.json()) as AdminProfileBody;

    const email =
      typeof body?.user?.email === "string"
        ? body.user.email.trim().toLowerCase()
        : "";

    const fullName =
      typeof body?.profile?.full_name === "string"
        ? body.profile.full_name.trim()
        : "";

    const phone =
      typeof body?.profile?.phone === "string"
        ? body.profile.phone.trim()
        : "";

    // 3. Kiểm tra dữ liệu.
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, message: "Email không hợp lệ." },
        { status: 400 },
      );
    }

    if (!fullName) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập họ và tên." },
        { status: 400 },
      );
    }

    if (!phone) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập số điện thoại." },
        { status: 400 },
      );
    }

    if (phone.length > 20) {
      return NextResponse.json(
        {
          success: false,
          message: "Số điện thoại không được vượt quá 20 ký tự.",
        },
        { status: 400 },
      );
    }

    const identityNumber = optionalString(
      body.profile?.identity_number,
    );

    if (identityNumber && identityNumber.length > 50) {
      return NextResponse.json(
        { success: false, message: "Số CCCD không được vượt quá 50 ký tự." },
        { status: 400 },
      );
    }

    const dateOfBirth = parseDateOfBirth(
      body.profile?.date_of_birth,
    );

    // 4. Chuẩn bị dữ liệu tài khoản ADMIN.
    // Không nhận role, status, password từ client.
    const adminData: Prisma.adminsCreateInput = {
      email,
      role: "LANDLORD",
      status: "INACTIVE",
      password_hash: null,
    };

    // 5. Chuẩn bị dữ liệu hồ sơ.
    const profileData: Prisma.profilesCreateInput = {
      full_name: fullName,
      phone,
      identity_number: identityNumber,
      date_of_birth: dateOfBirth,
      province_code: optionalString(body.profile?.province_code),
      ward_code: optionalString(body.profile?.ward_code),
      address_detail: optionalString(body.profile?.address_detail),
      avatar_url: null,
    };

    // 6. Tạo tài khoản ADMIN và hồ sơ trong transaction.
    const result = await profileService.createAdminProfile(
      profileData,
      adminData,
    );

    // 7. Trả kết quả.
    return NextResponse.json(
      {
        success: true,
        message: "Tạo tài khoản quản trị thành công.",
        data: JSON.parse(
          JSON.stringify(result, (_key, value) =>
            typeof value === "bigint" ? value.toString() : value,
          ),
        ),
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "INVALID_DATE_OF_BIRTH") {
        return NextResponse.json(
          { success: false, message: "Ngày sinh không hợp lệ." },
          { status: 400 },
        );
      }

      if (error.message === "ADMIN_EXISTS") {
        return NextResponse.json(
          { success: false, message: "Email này đã được sử dụng." },
          { status: 409 },
        );
      }

      if (error.message === "PROFILE_EXISTS") {
        return NextResponse.json(
          { success: false, message: "Thông tin hồ sơ đã tồn tại." },
          { status: 409 },
        );
      }

      if (error.message === "INVALID_RELATION") {
        return NextResponse.json(
          { success: false, message: "Thông tin liên kết không hợp lệ." },
          { status: 400 },
        );
      }
    }

    console.error("[POST /api/landlord/profiles/admin]", error);

    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi máy chủ." },
      { status: 500 },
    );
  }
}
