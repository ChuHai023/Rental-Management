
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  apiErrorResponse,
  apiSuccessResponse,
  serverErrorResponse,
} from "@/lib/utils/api-error";
import bcrypt from "bcryptjs";
import type { NextRequest } from "next/server";

type AccountType = "ADMIN" | "TENANT";

// api/auth/update/route.ts
export async function PATCH(req: NextRequest) {
  try {
    // 1. Kiểm tra đăng nhập
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập!", 401);
    }

    const accountType = session.user.accountType;

    if (
      accountType !== "ADMIN" &&
      accountType !== "TENANT"
    ) {
      return apiErrorResponse("Loại tài khoản không hợp lệ!", 403);
    }

    const accountId = BigInt(session.user.id);

    // 2. Lấy dữ liệu đầu vào
    const body = await req.json();

    const oldPassword = String(body.oldPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");

    if (!oldPassword || !newPassword || !confirmPassword) {
      return apiErrorResponse("Vui lòng nhập đầy đủ thông tin!", 400);
    }

    // 3. Kiểm tra mật khẩu mới
    const isValidPassword =
      newPassword.length >= 8 &&
      /[A-Z]/.test(newPassword) &&
      /[a-z]/.test(newPassword) &&
      /\d/.test(newPassword);

    if (!isValidPassword) {
      return apiErrorResponse(
        "Mật khẩu phải có ít nhất 8 ký tự, chữ hoa, chữ thường và số.",
        400,
      );
    }

    // 4. Kiểm tra mật khẩu xác nhận
    if (newPassword !== confirmPassword) {
      return apiErrorResponse(
        "Mật khẩu mới và xác nhận mật khẩu không khớp!",
        400,
      );
    }

    // 5. Không cho phép mật khẩu mới trùng mật khẩu cũ
    if (oldPassword === newPassword) {
      return apiErrorResponse(
        "Mật khẩu mới phải khác mật khẩu hiện tại!",
        400,
      );
    }

    // 6. Tìm tài khoản theo loại tài khoản
    const account =
      accountType === "ADMIN"
        ? await prisma.admins.findUnique({
            where: { id: accountId },
          })
        : await prisma.users.findUnique({
            where: { id: accountId },
          });

    if (!account) {
      return apiErrorResponse("Không tìm thấy tài khoản!", 404);
    }

    // 7. Kiểm tra mật khẩu hiện tại
    if (!account.password_hash) {
      return apiErrorResponse(
        "Tài khoản chưa có mật khẩu!",
        400,
      );
    }

    const isCorrectPassword = await bcrypt.compare(
      oldPassword,
      account.password_hash,
    );

    if (!isCorrectPassword) {
      return apiErrorResponse(
        "Mật khẩu hiện tại không chính xác!",
        400,
      );
    }

    // 8. Hash mật khẩu mới
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // 9. Cập nhật mật khẩu đúng bảng
    if (accountType === "ADMIN") {
      await prisma.admins.update({
        where: { id: accountId },
        data: {
          password_hash: passwordHash,
        },
      });
    } else {
      await prisma.users.update({
        where: { id: accountId },
        data: {
          password_hash: passwordHash,
        },
      });
    }

    return apiSuccessResponse(
      "Cập nhật mật khẩu thành công!",
      null,
      200,
    );
  } catch (error) {
    console.error("UPDATE PASSWORD ERROR:", error);
    return serverErrorResponse();
  }
}
