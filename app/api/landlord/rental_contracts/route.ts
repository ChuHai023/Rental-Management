import type { rental_contracts } from "@/generated/prisma/client";
import type { rental_contract_status } from "@/generated/prisma/enums";
import type {
  CreateFullContractRequestParams,
  ExpirationFilter,
} from "@/lib/api/repositories/rental_contracts/rental_contracts.repository";
import { rentalContractService } from "@/lib/api/services/rental_contracts/rental_contracts.service";
import type { ApiResponse, PaginationResult } from "@/lib/types/api.type";
import {
  apiErrorResponse,
  apiSuccessResponse,
  badRequestResponse,
  serverErrorResponse,
} from "@/lib/utils/api-error";
import { auth } from "@/auth";
import { serializeBigInt } from "@/lib/utils/serialize";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const page = searchParams.get("page")
      ? Number(searchParams.get("page"))
      : undefined;
    const limit = searchParams.get("limit")
      ? Number(searchParams.get("limit"))
      : undefined;
    const keyword = searchParams.get("keyword") || undefined;
    const status =
      (searchParams.get("status") as rental_contract_status) || undefined;
    const startDateFrom = searchParams.get("startDateFrom") || undefined;
    const startDateTo = searchParams.get("startDateTo") || undefined;
    const expirationFilter =
      (searchParams.get("expirationFilter") as ExpirationFilter) || undefined;
    const expiringInDays = searchParams.get("expiringInDays")
      ? Number(searchParams.get("expiringInDays"))
      : undefined;

    const result = await rentalContractService.getRentalContracts({
      page,
      limit,
      keyword,
      status,
      startDateFrom,
      startDateTo,
      expirationFilter,
      expiringInDays,
    });

    return NextResponse.json<ApiResponse<PaginationResult<rental_contracts>>>(
      {
        success: true,
        message: "Lấy danh sách hợp đồng thành công",
        data: serializeBigInt(result),
      },
      { status: 200 },
    );
  } catch (error) {
    return serverErrorResponse();
  }
}

export async function POST(req: NextRequest) {
  try {
    // 1. Kiểm tra đăng nhập
    const session = await auth();

    if (!session?.user?.id) {
      return apiErrorResponse("Vui lòng đăng nhập", 401);
    }

    // 2. Chỉ ADMIN mới được tạo hợp đồng
    if (session.user.accountType !== "ADMIN") {
      return apiErrorResponse(
        "Bạn không có quyền tạo hợp đồng",
        403,
      );
    }

    // 3. Nhận dữ liệu từ client
    const body: CreateFullContractRequestParams = await req.json();

    if (
      !body.inputRentalContract ||
      !body.tenants ||
      body.tenants.length === 0
    ) {
      return badRequestResponse(
        "Vui lòng cung cấp thông tin hợp đồng và ít nhất 1 người thuê.",
      );
    }

    // 4. Tạo hợp đồng và gắn ID admin từ session
    const rental_contract =
      await rentalContractService.createRentalContract({
        ...body,
        created_by_admin_id: BigInt(session.user.id),
      });

    return apiSuccessResponse(
      "Tạo mới hợp đồng thành công",
      rental_contract,
      201,
    );
  } catch (error) {
    if (error instanceof Error && error.message === "RENTAL_CONTRACT_EXISTS") {
      return apiErrorResponse("Lỗi trùng lặp tạo hợp đồng", 409);
    }

    return serverErrorResponse();
  }
}
