
"use client";

import type { ProfileWithUserV2 } from "@/lib/api/repositories/profiles/profiles.repository";
import type { RoomWithCurrentContract } from "@/lib/api/repositories/rooms/rooms.repository";
import type { TenantCurrentMeterReading } from "@/lib/types/room.type";
import type { ApiResponse } from "@/lib/types/api.type";

import {
  ArrowLeft,
  BedDouble,
  ChevronRight,
  House,
  LoaderCircle,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";

import TenantRoomDetail from "@/lib/components/tenant/rooms/RoomDetail";
import Link from "next/link";

type CurrentReadingsResponse = {
  roomId: string;
  contractId: string;
  readings: TenantCurrentMeterReading[];
};

type RentedRoom = {
  contractId: string;
  contractNumber: string;
  roomId: string;
  roomNumber: string;
  roomName?: string | null;
};

export default function ProfileDetail() {
  const { data: session, status } = useSession();

  const [profile, setProfile] =
    useState<ProfileWithUserV2 | null>(null);

  const [room, setRoom] =
    useState<RoomWithCurrentContract | null>(null);

  const [currentReadings, setCurrentReadings] = useState<
    TenantCurrentMeterReading[]
  >([]);

  const [selectedRoomId, setSelectedRoomId] =
    useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [roomLoading, setRoomLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);


  // DANH SÁCH PHÒNG ĐANG THUÊ


  const rentedRooms = useMemo<RentedRoom[]>(() => {
    const contracts = profile?.contract_tenants ?? [];

    const rooms = contracts
      .filter(
        (item) =>
          item.rental_contracts?.status === "ACTIVE" &&
          item.rental_contracts?.rooms,
      )
      .map((item) => {
        const contract = item.rental_contracts!;
        const rentedRoom = contract.rooms!;

        return {
          contractId: String(contract.id),
          contractNumber: contract.contract_number,
          roomId: String(rentedRoom.id),
          roomNumber: rentedRoom.room_number,
        };
      });

    // Tránh hiển thị trùng phòng nếu dữ liệu có liên kết lặp.
    return Array.from(
      new Map(rooms.map((item) => [item.roomId, item])).values(),
    );
  }, [profile]);


  // LẤY THÔNG TIN PHÒNG VÀ CHỈ SỐ ĐIỆN NƯỚC


  const fetchRoomData = useCallback(
    async (
      roomId: string,
      signal?: AbortSignal,
    ) => {
      const encodedRoomId = encodeURIComponent(roomId);

      const [roomRes, readingsRes] = await Promise.all([
        fetch(`/api/landlord/rooms/${encodedRoomId}`, {
          cache: "no-store",
          signal,
        }),

        fetch(
          `/api/landlord/rooms/${encodedRoomId}/meter_readings`,
          {
            cache: "no-store",
            signal,
          },
        ),
      ]);

      if (!roomRes.ok) {
        throw new Error("Không thể lấy thông tin phòng.");
      }

      const roomResult: ApiResponse<RoomWithCurrentContract> =
        await roomRes.json();

      if (!roomResult.data) {
        throw new Error("Không tìm thấy thông tin phòng.");
      }

      let readings: TenantCurrentMeterReading[] = [];

      if (readingsRes.ok) {
        const readingsResult: ApiResponse<CurrentReadingsResponse> =
          await readingsRes.json();

        readings = readingsResult.data?.readings ?? [];
      }

      return {
        room: roomResult.data,
        readings,
      };
    },
    [],
  );


  // TẢI DỮ LIỆU PROFILE BAN ĐẦU


  useEffect(() => {
    if (status === "loading") return;

    const controller = new AbortController();

    setProfile(null);
    setRoom(null);
    setCurrentReadings([]);
    setSelectedRoomId(null);
    setError(null);
    setRoomError(null);

    if (status !== "authenticated" || !session?.user?.id) {
      setLoading(false);
      setError("Vui lòng đăng nhập để xem thông tin.");

      return () => controller.abort();
    }

    const fetchData = async () => {
      try {
        setLoading(true);

        // 1. Lấy profile ID theo user ID.
        const userId = encodeURIComponent(session.user.id);

        const profileIdRes = await fetch(
          `/api/landlord/profiles/user/${userId}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        const profileIdResult = await profileIdRes.json();

        if (!profileIdRes.ok || !profileIdResult.data?.id) {
          throw new Error(
            profileIdResult.message ||
              "Không tìm thấy hồ sơ cá nhân.",
          );
        }

        const profileId = encodeURIComponent(
          String(profileIdResult.data.id),
        );

        // 2. Lấy thông tin profile và tất cả hợp đồng ACTIVE.
        const profileRes = await fetch(
          `/api/landlord/profiles/${profileId}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        const profileResult: ApiResponse<ProfileWithUserV2> =
          await profileRes.json();

        if (!profileRes.ok || !profileResult.data) {
          throw new Error(
            profileResult.message ||
              "Không thể lấy thông tin người thuê.",
          );
        }

        const currentProfile = profileResult.data;

        if (controller.signal.aborted) return;

        setProfile(currentProfile);

        // 3. Lọc các phòng thuộc hợp đồng ACTIVE.
        const activeRooms = (currentProfile.contract_tenants ?? [])
          .filter(
            (item) =>
              item.rental_contracts?.status === "ACTIVE" &&
              item.rental_contracts?.rooms,
          )
          .map((item) => ({
            roomId: String(item.rental_contracts!.rooms!.id),
          }));

        // Loại bỏ phòng trùng.
        const uniqueRooms = Array.from(
          new Map(
            activeRooms.map((item) => [item.roomId, item]),
          ).values(),
        );

        // 4. Chưa có phòng thuê.
        if (uniqueRooms.length === 0) {
          setSelectedRoomId(null);
          setRoom(null);
          setCurrentReadings([]);
          return;
        }

        // 5. Mặc định chọn phòng đầu tiên.
        const firstRoomId = uniqueRooms[0].roomId;

        setSelectedRoomId(firstRoomId);

        const result = await fetchRoomData(
          firstRoomId,
          controller.signal,
        );

        if (controller.signal.aborted) return;

        setRoom(result.room);
        setCurrentReadings(result.readings);
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải dữ liệu.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void fetchData();

    return () => controller.abort();
  }, [
    session?.user?.id,
    status,
    fetchRoomData,
  ]);


  // CHỌN PHÒNG KHÁC


  const handleSelectRoom = async (roomId: string) => {
    if (roomId === selectedRoomId || roomLoading) return;

    const controller = new AbortController();

    try {
      setRoomLoading(true);
      setRoomError(null);

      // Xóa dữ liệu phòng cũ để tránh hiển thị nhầm.
      setRoom(null);
      setCurrentReadings([]);

      setSelectedRoomId(roomId);

      const result = await fetchRoomData(
        roomId,
        controller.signal,
      );

      setRoom(result.room);
      setCurrentReadings(result.readings);
    } catch (err) {
      setRoomError(
        err instanceof Error
          ? err.message
          : "Không thể tải thông tin phòng.",
      );
    } finally {
      setRoomLoading(false);
    }
  };


  // RENDER LOADING


  if (status === "loading" || loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-2 text-gray-500">
        <LoaderCircle className="h-5 w-5 animate-spin" />
        Đang tải thông tin phòng...
      </div>
    );
  }


  // RENDER ERROR


  if (error) {
    return (
      <div className="space-y-4 p-4">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="inline-flex items-center gap-2 text-sm text-gray-600 transition hover:text-blue-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại
        </button>

        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
          {error}
        </div>
      </div>
    );
  }


  // KHÔNG TÌM THẤY PROFILE


  if (!profile) {
    return (
      <div className="p-8 text-center text-slate-500">
        Không tìm thấy thông tin người thuê.
      </div>
    );
  }


  // CHƯA CÓ PHÒNG THUÊ


  if (rentedRooms.length === 0) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-6 md:px-7 md:py-8">
        <div className="mx-auto max-w-7xl">
       
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
              <BedDouble className="h-7 w-7 text-slate-400" />
            </div>

            <p className="mt-4 font-semibold text-slate-700">
              Bạn chưa có phòng thuê
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Hiện tại chưa tìm thấy hợp đồng thuê phòng đang hoạt động.
            </p>
          </div>
        </div>
      </main>
    );
  }


  // MAIN UI


  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 md:px-7 md:py-8">
      <div className="mx-auto max-w-7xl space-y-6">
           <div className="flex items-center gap-2 text-sm text-slate-500">
            <House size={16} />
            <Link href = "/tenant/dashboard" className="hover:underline hover:text-blue-600"><span>Xóm Cũ</span></Link>
            <ChevronRight size={14} />
            <span className="text-blue-600">Chi tiết phòng</span>
          </div>
        {/* DANH SÁCH PHÒNG ĐANG THUÊ */}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Phòng đang thuê
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Bạn hiện có {rentedRooms.length} phòng đang thuê.
                Chọn phòng để xem chi tiết.
              </p>
            </div>

            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700">
              <span className="h-2 w-2 rounded-full bg-green-500" />
              {rentedRooms.length} phòng hoạt động
            </div>
          </div>

          {/* ROOM SELECTOR */}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rentedRooms.map((item) => {
              const isSelected =
                selectedRoomId === item.roomId;

              return (
                <button
                  key={item.contractId}
                  type="button"
                  disabled={roomLoading}
                  onClick={() => handleSelectRoom(item.roomId)}
                  className={`group rounded-xl border p-4 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                    isSelected
                      ? "border-blue-500 bg-blue-50 shadow-sm ring-1 ring-blue-500"
                      : "border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                          isSelected
                            ? "bg-blue-600 text-white"
                            : "bg-slate-100 text-slate-500 group-hover:bg-blue-100 group-hover:text-blue-600"
                        }`}
                      >
                        <BedDouble className="h-5 w-5" />
                      </div>

                      <div className="min-w-0">
                        <p
                          className={`truncate font-bold ${
                            isSelected
                              ? "text-blue-700"
                              : "text-slate-800"
                          }`}
                        >
                          Phòng {item.roomNumber}
                        </p>

                        {item.roomName && (
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {item.roomName}
                          </p>
                        )}
                      </div>
                    </div>

                    {isSelected && (
                      <span className="shrink-0 rounded-full bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white">
                        Đang xem
                      </span>
                    )}
                  </div>

                  <div className="mt-4 space-y-1.5 border-t border-slate-200/70 pt-3">
                    <p className="text-xs text-slate-500">
                      Mã hợp đồng
                    </p>

                    <p className="truncate text-sm font-medium text-slate-700">
                      {item.contractNumber}
                    </p>
                  </div>

                  <div
                    className={`mt-3 flex items-center gap-1.5 text-xs font-medium ${
                      isSelected
                        ? "text-blue-700"
                        : "text-slate-500 group-hover:text-blue-600"
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Xem thông tin phòng
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* CHI TIẾT PHÒNG ĐƯỢC CHỌN */}

        <section className="space-y-4">
          {roomError && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <p>{roomError}</p>

              <button
                type="button"
                onClick={() => {
                  if (selectedRoomId) {
                    void handleSelectRoom(
                      // Chọn lại cùng phòng để thử tải lại.
                      "",
                    );
                  }
                }}
                className="inline-flex shrink-0 items-center gap-1 font-medium hover:underline"
              >
                <RefreshCw className="h-4 w-4" />
                Thử lại
              </button>
            </div>
          )}

          {roomLoading ? (
            <div className="flex min-h-64 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-slate-500">
              <LoaderCircle className="h-5 w-5 animate-spin" />
              Đang tải thông tin phòng...
            </div>
          ) : room ? (
            <TenantRoomDetail
              room={room}
              currentReadings={currentReadings}
            />
          ) : (
            !roomError && (
              <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white text-sm text-slate-500">
                Chọn một phòng để xem thông tin chi tiết.
              </div>
            )
          )}
        </section>
      </div>
    </main>
  );
}
