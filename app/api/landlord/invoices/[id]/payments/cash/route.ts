import { auth } from "@/auth";
import { paymentService } from "@/lib/api/services/payments/payment.service";
import { serializeBigInt } from "@/lib/utils/serialize";
import { NextRequest, NextResponse } from "next/server";

type Context = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, { params }: Context) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { message: "Vui lòng đăng nhập." },
        { status: 401 },
      );
    }

    if (session.user.role !== "LANDLORD") {
      return NextResponse.json(
        { message: "Bạn không có quyền thực hiện thao tác này." },
        { status: 403 },
      );
    }

    const { id } = await params;
    const body = await request.json();

    const payment = await paymentService.createCashPayment({
      invoiceId: id,
      landlordId: session.user.id,
      body,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Ghi nhận thanh toán tiền mặt thành công.",
        data: serializeBigInt(payment),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST cash payment error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Không thể ghi nhận thanh toán.",
      },
      { status: 400 },
    );
  }
}
