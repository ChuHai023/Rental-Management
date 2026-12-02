
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { jwtVerify } from "jose";
import { NextResponse } from "next/server";

type AccountType = "ADMIN" | "TENANT";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const resetToken = String(body.resetToken ?? "");
    const password = String(body.password ?? "");

    if (!resetToken || !password) {
      return NextResponse.json(
        { error: "Dữ liệu không hợp lệ!" },
        { status: 400 },
      );
    }

    // 1. Kiểm tra mật khẩu ở SERVER
    const isValidPassword =
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /\d/.test(password);

    if (!isValidPassword) {
      return NextResponse.json(
        {
          error:
            "Mật khẩu phải có ít nhất 8 ký tự, chữ hoa, chữ thường và số.",
        },
        { status: 400 },
      );
    }

    // 2. Kiểm tra AUTH_SECRET
    const authSecret = process.env.AUTH_SECRET;

    if (!authSecret) {
      console.error("AUTH_SECRET chưa được cấu hình!");

      return NextResponse.json(
        { error: "Server chưa được cấu hình!" },
        { status: 500 },
      );
    }

    // 3. Xác minh reset token
    let payload;

    try {
      const result = await jwtVerify(
        resetToken,
        new TextEncoder().encode(authSecret),
        {
          algorithms: ["HS256"],
        },
      );

      payload = result.payload;
    } catch {
      return NextResponse.json(
        {
          error: "Reset token không hợp lệ hoặc đã hết hạn!",
        },
        { status: 401 },
      );
    }

    // 4. Kiểm tra payload
    if (
      payload.purpose !== "password-reset" ||
      typeof payload.accountId !== "string" ||
      typeof payload.otpId !== "string" ||
      !["ADMIN", "TENANT"].includes(
        String(payload.accountType),
      )
    ) {
      return NextResponse.json(
        { error: "Reset token không hợp lệ!" },
        { status: 401 },
      );
    }

    const accountId = BigInt(payload.accountId);
    const otpId = BigInt(payload.otpId);
    const accountType = payload.accountType as AccountType;

    // 5. Hash mật khẩu mới
    const passwordHash = await bcrypt.hash(password, 12);
    const now = new Date();

    // 6. Cập nhật mật khẩu và sử dụng OTP trong cùng transaction
    await prisma.$transaction(async (tx) => {
      // Tìm OTP đúng với tài khoản
      const resetOtp = await tx.password_reset_otps.findFirst({
        where: {
          id: otpId,
          ...(accountType === "ADMIN"
            ? { admin_id: accountId }
            : { user_id: accountId }),
          used_at: null,
          expires_at: {
            gt: now,
          },
          attempts: {
            lt: 5,
          },
        },
      });

      if (!resetOtp) {
        throw new Error("INVALID_RESET_OTP");
      }

      // Cập nhật mật khẩu đúng bảng
      if (accountType === "ADMIN") {
        const admin = await tx.admins.findUnique({
          where: { id: accountId },
          select: { id: true, status: true },
        });

        if (!admin || admin.status !== "ACTIVE") {
          throw new Error("ACCOUNT_NOT_FOUND");
        }

        await tx.admins.update({
          where: { id: accountId },
          data: {
            password_hash: passwordHash,
            updated_at: now,
          },
        });
      } else {
        const user = await tx.users.findUnique({
          where: { id: accountId },
          select: { id: true, status: true },
        });

        if (!user || user.status !== "ACTIVE") {
          throw new Error("ACCOUNT_NOT_FOUND");
        }

        await tx.users.update({
          where: { id: accountId },
          data: {
            password_hash: passwordHash,
            updated_at: now,
          },
        });
      }

      // Đánh dấu OTP đã sử dụng
      await tx.password_reset_otps.update({
        where: { id: otpId },
        data: {
          used_at: now,
        },
      });

      // Vô hiệu hóa các OTP reset còn lại của tài khoản
      await tx.password_reset_otps.updateMany({
        where: {
          ...(accountType === "ADMIN"
            ? { admin_id: accountId }
            : { user_id: accountId }),
          used_at: null,
        },
        data: {
          used_at: now,
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: "Đổi mật khẩu thành công!",
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "INVALID_RESET_OTP") {
        return NextResponse.json(
          {
            error: "OTP không hợp lệ, đã hết hạn hoặc đã được sử dụng!",
          },
          { status: 401 },
        );
      }

      if (error.message === "ACCOUNT_NOT_FOUND") {
        return NextResponse.json(
          { error: "Tài khoản không tồn tại hoặc không hoạt động!" },
          { status: 404 },
        );
      }
    }

    console.error("RESET PASSWORD ERROR:", error);

    return NextResponse.json(
      {
        error: "Không thể đổi mật khẩu. Vui lòng thử lại.",
      },
      { status: 500 },
    );
  }
}
