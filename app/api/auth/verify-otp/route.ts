
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

type AccountType = "ADMIN" | "TENANT";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();

    const otp = String(body.otp ?? "").trim();
    const accountType = String(body.accountType ?? "") as AccountType;

    if (
      !email ||
      !/^\d{6}$/.test(otp) ||
      !["ADMIN", "TENANT"].includes(accountType)
    ) {
      return NextResponse.json(
        { message: "OTP không hợp lệ!" },
        { status: 400 },
      );
    }

    // 1. Tìm tài khoản theo loại tài khoản
    const account =
      accountType === "ADMIN"
        ? await prisma.admins.findUnique({
            where: { email },
            select: { id: true, status: true },
          })
        : await prisma.users.findUnique({
            where: { email },
            select: { id: true, status: true },
          });

    if (!account || account.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "OTP không hợp lệ!" },
        { status: 400 },
      );
    }

    // 2. Tìm OTP tương ứng với tài khoản
    const resetOtp = await prisma.password_reset_otps.findFirst({
      where: {
        ...(accountType === "ADMIN"
          ? { admin_id: account.id }
          : { user_id: account.id }),
        used_at: null,
      },
      orderBy: {
        created_at: "desc",
      },
    });

    if (!resetOtp) {
      return NextResponse.json(
        {
          message: "OTP không tồn tại hoặc đã được sử dụng!",
        },
        { status: 400 },
      );
    }

    // 3. Kiểm tra thời hạn
    if (resetOtp.expires_at < new Date()) {
      return NextResponse.json(
        {
          message: "OTP đã hết hạn!",
        },
        { status: 400 },
      );
    }

    // 4. Kiểm tra số lần nhập sai
    if (resetOtp.attempts >= 5) {
      return NextResponse.json(
        {
          message:
            "Bạn đã nhập sai OTP quá nhiều lần. Vui lòng yêu cầu mã mới.",
        },
        { status: 400 },
      );
    }

    // 5. So sánh OTP
    const isValid = await bcrypt.compare(otp, resetOtp.otp_hash);

    if (!isValid) {
      await prisma.password_reset_otps.update({
        where: {
          id: resetOtp.id,
        },
        data: {
          attempts: {
            increment: 1,
          },
        },
      });

      return NextResponse.json(
        {
          message: "OTP không chính xác!",
        },
        { status: 400 },
      );
    }

    // 6. Tạo reset token
    const secret = process.env.AUTH_SECRET;

    if (!secret) {
      console.error("AUTH_SECRET chưa được cấu hình!");

      return NextResponse.json(
        {
          message: "Server chưa được cấu hình AUTH_SECRET!",
        },
        { status: 500 },
      );
    }

    const resetToken = await new SignJWT({
      accountId: account.id.toString(),
      accountType,
      otpId: resetOtp.id.toString(),
      purpose: "password-reset",
    })
      .setProtectedHeader({
        alg: "HS256",
      })
      .setIssuedAt()
      .setExpirationTime("10m")
      .sign(new TextEncoder().encode(secret));

    return NextResponse.json({
      success: true,
      message: "OTP hợp lệ!",
      resetToken,
    });
  } catch (error) {
    console.error("VERIFY OTP ERROR:", error);

    return NextResponse.json(
      {
        message: "Có lỗi xảy ra!",
      },
      { status: 500 },
    );
  }
}
