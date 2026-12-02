


import { profileService } from "@/lib/api/services/profiles/profile.service";
import type { routeContext } from "@/lib/types/api.type";
import {
  apiErrorResponse,
  apiSuccessResponse,
  serverErrorResponse,
} from "@/lib/utils/api-error";
import { invalidIdResponse, parseId } from "@/lib/utils/function";
import { serializeBigInt } from "@/lib/utils/serialize";
import { type NextRequest } from "next/server";

export async function GET(req: NextRequest, { params }: routeContext) {
  try {
    const { id } = await params;
    const profileId = parseId(id);

    if (profileId === null) {
      return invalidIdResponse();
    }

    const profile = await profileService.getById(profileId);

    return apiSuccessResponse(
      "Lấy thông tin hồ sơ thành công",
      serializeBigInt(profile),
      200,
    );
  } catch (err) {
    if (err instanceof Error && err.message === "PROFILE_NOT_FOUND") {
      return apiErrorResponse("Không tìm thấy hồ sơ", 404);
    }

    console.error("GET PROFILE ERROR:", err);
    return serverErrorResponse();
  }
}

export async function PUT(req: NextRequest, { params }: routeContext) {
  try {
    const { id } = await params;
    const profileId = parseId(id);

    if (profileId === null) {
      return invalidIdResponse();
    }

    const body = await req.json();

    const profile = await profileService.updateProfile(profileId, body);

    return apiSuccessResponse(
      "Cập nhật hồ sơ thành công",
      serializeBigInt(profile),
      200,
    );
  } catch (err) {
    if (err instanceof Error && err.message === "PROFILE_NOT_FOUND") {
      return apiErrorResponse("Không tìm thấy hồ sơ", 404);
    }

    console.error("PUT PROFILE ERROR:", err);
    return serverErrorResponse();
  }
}

export async function DELETE(req: NextRequest, { params }: routeContext) {
  try {
    const { id } = await params;
    const profileId = parseId(id);

    if (profileId === null) {
      return invalidIdResponse();
    }

    await profileService.deleteProfile(profileId);

    return apiSuccessResponse("Xóa hồ sơ thành công", null, 200);
  } catch (err) {
    if (err instanceof Error && err.message === "PROFILE_NOT_FOUND") {
      return apiErrorResponse("Không tìm thấy hồ sơ", 404);
    }

    if (err instanceof Error && err.message === "PROFILE_IN_USE") {
      return apiErrorResponse("Không thể xóa hồ sơ vì đang được sử dụng", 409);
    }

    console.error("DELETE PROFILE ERROR:", err);
    return serverErrorResponse();
  }
}
