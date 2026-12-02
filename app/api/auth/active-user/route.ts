
import { auth } from "@/auth";
import {
  account_status,
  Prisma,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { sendActiveUser } from "@/lib/types/email";
import {
  apiErrorResponse,
  apiSuccessResponse,
  serverErrorResponse,
} from "@/lib/utils/api-error";
import { parseId } from "@/lib/utils/function";
import { createHash, randomBytes } from "crypto";
import type { NextRequest } from "next/server";

type AccountType = "TENANT" | "ADMIN";

type ActivationBody = {
  accountType?: AccountType;
  userId?: string | number;
  adminId?: string | number;
};

export async function POST(req: NextRequest) {
  let invitationId: bigint | null = null;

  try {
    // 1. Kiểm tra quyền thực hiện.
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập.", 401);
    }

    if (
      session.user.accountType !== "ADMIN" ||
      session.user.role !== "LANDLORD"
    ) {
      return apiErrorResponse(
        "Bạn không có quyền thực hiện thao tác này.",
        403,
      );
    }

    // 2. Đọc và xác định loại tài khoản.
    const body = (await req.json()) as ActivationBody;

    // Mặc định TENANT để tương thích với frontend cũ đang gửi userId.
    const accountType = body.accountType ?? "TENANT";

    if (accountType !== "TENANT" && accountType !== "ADMIN") {
      return apiErrorResponse("Loại tài khoản không hợp lệ.", 400);
    }

    const rawId =
        accountType === "ADMIN" ? body.adminId : body.userId;

      if (rawId === undefined || rawId === null) {
        return apiErrorResponse("ID tài khoản không hợp lệ", 400);
      }

      const accountId = parseId(String(rawId));

      if (accountId === null) {
        return apiErrorResponse("ID tài khoản không hợp lệ", 400);
      }

    if (accountId === null) {
      return apiErrorResponse(
        "Vui lòng cung cấp ID tài khoản hợp lệ.",
        400,
      );
    }

    // 3. Tìm tài khoản theo loại.
    let email: string;

    if (accountType === "TENANT") {
      const user = await prisma.users.findUnique({
        where: { id: accountId },
      });

      if (!user) {
        return apiErrorResponse("Không tìm thấy tài khoản người thuê.", 404);
      }

      if (user.status === account_status.ACTIVE) {
        return apiErrorResponse("Tài khoản đã được kích hoạt.", 400);
      }

      if (user.password_hash !== null) {
        return apiErrorResponse("Tài khoản đã có mật khẩu.", 400);
      }

      email = user.email;
    } else {
      const admin = await prisma.admins.findUnique({
        where: { id: accountId },
      });

      if (!admin) {
        return apiErrorResponse("Không tìm thấy tài khoản quản trị viên.", 404);
      }

      if (admin.status === account_status.ACTIVE) {
        return apiErrorResponse("Tài khoản đã được kích hoạt.", 400);
      }

      if (admin.password_hash !== null) {
        return apiErrorResponse("Tài khoản đã có mật khẩu.", 400);
      }

      email = admin.email;
    }

    // 4. Tạo token ngẫu nhiên và hash token.
    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");

    // Invitation có hiệu lực trong 24 giờ.
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // 5. Thu hồi lời mời cũ và tạo lời mời mới trong transaction.
    const invitation = await prisma.$transaction(async (tx) => {
      const oldInvitationsWhere =
        accountType === "TENANT"
          ? { user_id: accountId, admin_id: null, status: "PENDING" as const }
          : { admin_id: accountId, user_id: null, status: "PENDING" as const };

      await tx.invitations.updateMany({
        where: oldInvitationsWhere,
        data: {
          status: "REVOKED",
        },
      });

      return tx.invitations.create({
        data: {
          user_id: accountType === "TENANT" ? accountId : null,
          admin_id: accountType === "ADMIN" ? accountId : null,
          token_hash: tokenHash,
          status: "PENDING",
          expires_at: expiresAt,
        },
      });
    });

    invitationId = invitation.id;

    // 6. Tạo đường dẫn kích hoạt.
    const appUrl = process.env.APP_URL;

    if (!appUrl) {
      throw new Error("APP_URL_NOT_CONFIGURED");
    }

    const activationLink =
      `${appUrl.replace(/\/$/, "")}/public/auth/activate?token=${token}`;

    // 7. Gửi email.
    await sendActiveUser(email, activationLink);

    return apiSuccessResponse(
      "Đã tạo lời mời và gửi email kích hoạt tài khoản.",
      {
        accountType,
        email,
        expiresAt,
      },
      200,
    );
  } catch (error) {
    console.error("[active-user API] Lỗi:", error);

    // Nếu gửi email hoặc xử lý sau khi tạo invitation thất bại,
    // thu hồi invitation mới để tránh giữ lời mời chưa gửi được.
    if (invitationId !== null) {
      try {
        await prisma.invitations.updateMany({
          where: {
            id: invitationId,
            status: "PENDING",
          },
          data: {
            status: "REVOKED",
          },
        });
      } catch (revokeError) {
        console.error(
          "[active-user API] Không thể thu hồi invitation:",
          revokeError,
        );
      }
    }

    if (
      error instanceof Error &&
      error.message === "APP_URL_NOT_CONFIGURED"
    ) {
      return apiErrorResponse(
        "Chưa cấu hình địa chỉ ứng dụng.",
        500,
      );
    }

    return serverErrorResponse();
  }
}
