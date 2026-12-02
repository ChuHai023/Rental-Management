
import {
  account_status,
  invitation_status,
} from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import {
  apiErrorResponse,
  apiSuccessResponse,
  serverErrorResponse,
} from "@/lib/utils/api-error";

import bcrypt from "bcryptjs";
import { createHash } from "crypto";
import type { NextRequest } from "next/server";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function validatePassword(password: string) {
  return (
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password)
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const token = String(body.token ?? "").trim();
    const newPassword = String(body.newPassword ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");

    // 1. Kiểm tra dữ liệu đầu vào.
    if (!token || !newPassword || !confirmPassword) {
      return apiErrorResponse("Vui lòng nhập đầy đủ thông tin", 400);
    }

    // 2. Kiểm tra độ mạnh mật khẩu.
    if (!validatePassword(newPassword)) {
      return apiErrorResponse(
        "Mật khẩu phải có ít nhất 8 ký tự, chữ hoa, chữ thường và số.",
        400,
      );
    }

    // 3. Kiểm tra xác nhận mật khẩu.
    if (newPassword !== confirmPassword) {
      return apiErrorResponse(
        "Mật khẩu mới và xác nhận mật khẩu không khớp",
        400,
      );
    }

    // 4. Hash token để tìm invitation.
    const tokenHash = hashToken(token);

    const invitation = await prisma.invitations.findUnique({
      where: {
        token_hash: tokenHash,
      },
      include: {
        users: true,
        admins: true,
      },
    });

    if (!invitation) {
      return apiErrorResponse(
        "Lời mời kích hoạt không hợp lệ",
        400,
      );
    }

    // 5. Xác định loại tài khoản.
    const hasUser = invitation.user_id !== null;
    const hasAdmin = invitation.admin_id !== null;

    // Invitation phải liên kết chính xác một tài khoản.
    if (hasUser === hasAdmin) {
      return apiErrorResponse(
        "Lời mời không liên kết với tài khoản hợp lệ",
        400,
      );
    }

    const account = hasAdmin
      ? invitation.admins
      : invitation.users;

    if (!account) {
      return apiErrorResponse(
        "Không tìm thấy tài khoản liên kết với lời mời",
        400,
      );
    }

    // 6. Kiểm tra trạng thái invitation.
    if (invitation.status !== invitation_status.PENDING) {
      return apiErrorResponse(
        "Lời mời đã được sử dụng hoặc không còn hiệu lực",
        400,
      );
    }

    // 7. Kiểm tra thời hạn invitation.
    if (invitation.expires_at <= new Date()) {
      return apiErrorResponse(
        "Lời mời đã hết hạn. Vui lòng yêu cầu gửi lại lời mời.",
        400,
      );
    }

    // 8. Kiểm tra trạng thái tài khoản.
    if (account.status === account_status.ACTIVE) {
      return apiErrorResponse(
        "Tài khoản đã được kích hoạt",
        400,
      );
    }

    if (account.password_hash !== null) {
      return apiErrorResponse(
        "Tài khoản đã được thiết lập mật khẩu",
        400,
      );
    }

    // 9. Hash mật khẩu.
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const now = new Date();

    // 10. Cập nhật tài khoản và invitation trong cùng transaction.
    await prisma.$transaction(async (tx) => {
      // Đánh dấu invitation đã được chấp nhận.
      const invitationResult = await tx.invitations.updateMany({
        where: {
          id: invitation.id,
          status: invitation_status.PENDING,
          expires_at: {
            gt: now,
          },
        },
        data: {
          status: invitation_status.ACCEPTED,
          accepted_at: now,
        },
      });

      if (invitationResult.count !== 1) {
        throw new Error("INVITATION_INVALID");
      }

      // Kích hoạt tài khoản người thuê.
      if (hasUser && invitation.user_id !== null) {
        const userResult = await tx.users.updateMany({
          where: {
            id: invitation.user_id,
            status: {
              not: account_status.ACTIVE,
            },
            password_hash: null,
          },
          data: {
            password_hash: passwordHash,
            status: account_status.ACTIVE,
            activated_at: now,
          },
        });

        if (userResult.count !== 1) {
          throw new Error("ACCOUNT_ALREADY_ACTIVATED");
        }
      }

      // Kích hoạt tài khoản quản trị viên.
      if (hasAdmin && invitation.admin_id !== null) {
        const adminResult = await tx.admins.updateMany({
          where: {
            id: invitation.admin_id,
            status: {
              not: account_status.ACTIVE,
            },
            password_hash: null,
          },
          data: {
            password_hash: passwordHash,
            status: account_status.ACTIVE,
            activated_at: now,
          },
        });

        if (adminResult.count !== 1) {
          throw new Error("ACCOUNT_ALREADY_ACTIVATED");
        }
      }
    });

    return apiSuccessResponse(
      "Kích hoạt tài khoản và thiết lập mật khẩu thành công",
      {
        accountType: hasAdmin ? "ADMIN" : "TENANT",
      },
      200,
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "INVITATION_INVALID") {
        return apiErrorResponse(
          "Lời mời đã được sử dụng hoặc hết hạn",
          400,
        );
      }

      if (error.message === "ACCOUNT_ALREADY_ACTIVATED") {
        return apiErrorResponse(
          "Tài khoản đã được kích hoạt hoặc đã có mật khẩu",
          400,
        );
      }
    }

    console.error("Lỗi khi kích hoạt tài khoản:", error);
    return serverErrorResponse();
  }
}

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token")?.trim();

    if (!token) {
      return apiErrorResponse(
        "Thiếu mã kích hoạt tài khoản",
        400,
      );
    }

    // 1. Tìm invitation.
    const tokenHash = hashToken(token);

    const invitation = await prisma.invitations.findUnique({
      where: {
        token_hash: tokenHash,
      },
      include: {
        users: {
          include: {
            profiles: true,
          },
        },
        admins: {
          include: {
            profiles: true,
          },
        },
      },
    });

    if (!invitation) {
      return apiErrorResponse(
        "Liên kết kích hoạt không hợp lệ",
        400,
      );
    }

    // 2. Xác định loại tài khoản.
    const hasUser = invitation.user_id !== null;
    const hasAdmin = invitation.admin_id !== null;

    if (hasUser === hasAdmin) {
      return apiErrorResponse(
        "Lời mời không liên kết với tài khoản hợp lệ",
        400,
      );
    }

    const account = hasAdmin
      ? invitation.admins
      : invitation.users;

    if (!account) {
      return apiErrorResponse(
        "Không tìm thấy tài khoản liên kết với lời mời",
        400,
      );
    }

    // 3. Kiểm tra invitation.
    if (invitation.status !== invitation_status.PENDING) {
      return apiErrorResponse(
        "Lời mời đã được sử dụng hoặc không còn hiệu lực",
        400,
      );
    }

    if (invitation.expires_at <= new Date()) {
      return apiErrorResponse(
        "Lời mời đã hết hạn. Vui lòng yêu cầu gửi lại lời mời.",
        400,
      );
    }

    // 4. Kiểm tra tài khoản.
    if (
      account.status === account_status.ACTIVE ||
      account.password_hash !== null
    ) {
      return apiErrorResponse(
        "Tài khoản đã được kích hoạt hoặc đã thiết lập mật khẩu",
        400,
      );
    }

    // 5. Trả thông tin cho trang kích hoạt.
    const fullName = hasAdmin
      ? invitation.admins?.profiles?.full_name
      : invitation.users?.profiles?.full_name;

    return apiSuccessResponse(
      "Lời mời kích hoạt hợp lệ",
      {
        fullName: fullName ?? "",
        email: account.email,
        accountType: hasAdmin ? "ADMIN" : "TENANT",
      },
      200,
    );
  } catch (error) {
    console.error("Lỗi kiểm tra lời mời kích hoạt:", error);
    return serverErrorResponse();
  }
}
