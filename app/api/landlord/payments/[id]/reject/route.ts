
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { paymentService } from "@/lib/api/services/payments/payment.service";
import { serializeBigInt } from "@/lib/utils/serialize";

type Context = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: NextRequest,
  { params }: Context,
) {
  try {
    const session = await auth();

    // Kiểm tra đăng nhập
    if (!session?.user?.id) {
      return NextResponse.json(
        { message: "Vui lòng đăng nhập." },
        { status: 401 },
      );
    }

    // Chỉ cho phép tài khoản quản trị viên
    if (
      session.user.role !== "LANDLORD" ||
      session.user.accountType !== "ADMIN"
    ) {
      return NextResponse.json(
        { message: "Bạn không có quyền thực hiện thao tác này." },
        { status: 403 },
      );
    }

    const { id } = await params;
    const body = await request.json();

    // Từ chối giao dịch chuyển khoản
    const payment = await paymentService.rejectBankTransfer(
      id,
      body.reason,
      session.user.id,
    );

    return NextResponse.json({
      message: "Đã từ chối giao dịch.",
      data: serializeBigInt(payment),
    });
  } catch (error) {
    console.error("PATCH reject payment error:", error);

    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Không thể từ chối giao dịch.",
      },
      { status: 400 },
    );
  }
}
