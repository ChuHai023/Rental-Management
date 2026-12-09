
"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import {
  Users,
  UserRound,
  Loader2,
  CalendarDays,
  House,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";

type TenantRole = "REPRESENTATIVE" | "MEMBER";

type Roommate = {
  id: string;
  profile_id: string;
  role: TenantRole;
  status: "ACTIVE" | "LEFT";
  joined_at: string;
  profiles: {
    id: string;
    full_name: string;
  } | null;
};

type ContractReference = {
  status: string;
  rental_contracts: {
    id: string;
    status: string;
  } | null;
};

type ContractDetail = {
  id: string;
  contract_number: string;
  status: string;
  rooms: {
    id: string;
    room_number: string;
  } | null;
  contract_tenants: Roommate[];
};

type RoommateGroup = {
  contractId: string;
  contractNumber: string;
  roomId: string;
  roomNumber: string;
  roommates: Roommate[];
};

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
};

function formatDate(value?: string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

function unwrapData<T>(data: any): T {
  return (data?.data ?? data) as T;
}

export default function RoommatesPage() {
  const { data: session, status: sessionStatus } = useSession();

  const [groups, setGroups] = useState<RoommateGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const fetchRoommates = useCallback(
    async (signal: AbortSignal) => {
      const userId = session?.user?.id;

      if (!userId) return;

      try {
        setLoading(true);
        setError(null);
        setGroups([]);

        // 1. Lấy profile ID của người đang đăng nhập.
        const profileResponse = await fetch(
          `/api/landlord/profiles/user/${encodeURIComponent(userId)}`,
          {
            cache: "no-store",
            signal,
          }
        );

        const profileResult: ApiResponse<{ id: string }> =
          await profileResponse.json();

        if (!profileResponse.ok || !profileResult.success) {
          throw new Error(
            profileResult.message || "Không tìm thấy hồ sơ người thuê."
          );
        }

        const profileId = String(profileResult.data.id);

        // 2. Lấy thông tin profile và các hợp đồng đã tham gia.
        const profileDetailResponse = await fetch(
          `/api/landlord/profiles/${encodeURIComponent(profileId)}`,
          {
            cache: "no-store",
            signal,
          }
        );

        const profileDetailResult = await profileDetailResponse.json();

        if (
          !profileDetailResponse.ok ||
          !profileDetailResult.success
        ) {
          throw new Error(
            profileDetailResult.message ||
              "Không thể tải thông tin hợp đồng."
          );
        }

        const profile = unwrapData<{
          contract_tenants: ContractReference[];
        }>(profileDetailResult.data);

        // 3. Lấy tất cả hợp đồng đang hiệu lực.
        const activeContractIds = [
          ...new Set(
            (profile.contract_tenants ?? [])
              .filter(
                (item) =>
                  item.status === "ACTIVE" &&
                  item.rental_contracts?.status === "ACTIVE"
              )
              .map((item) => String(item.rental_contracts!.id))
          ),
        ];

        if (activeContractIds.length === 0) {
          if (!signal.aborted) {
            setGroups([]);
          }
          return;
        }

        // 4. Lấy chi tiết tất cả hợp đồng song song.
        const contractResults = await Promise.all(
          activeContractIds.map(async (contractId) => {
            const response = await fetch(
              `/api/landlord/rental_contracts/${encodeURIComponent(
                contractId
              )}`,
              {
                cache: "no-store",
                signal,
              }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
              throw new Error(
                result.message ||
                  "Không thể tải danh sách người ở cùng."
              );
            }

            return unwrapData<ContractDetail>(result.data);
          })
        );

        if (signal.aborted) return;

        // 5. Tạo danh sách người ở cùng theo từng phòng.
        const roommateGroups: RoommateGroup[] = contractResults
          .filter(
            (contract) =>
              contract.status === "ACTIVE" &&
              contract.rooms !== null
          )
          .map((contract) => {
            const activeRoommates = (
              contract.contract_tenants ?? []
            )
              .filter(
                (tenant) =>
                  tenant.status === "ACTIVE" &&
                  String(tenant.profile_id) !== profileId &&
                  tenant.profiles !== null
              )
              .sort((a, b) => {
                if (a.role === b.role) return 0;

                return a.role === "REPRESENTATIVE" ? -1 : 1;
              });

            return {
              contractId: String(contract.id),
              contractNumber: contract.contract_number,
              roomId: String(contract.rooms!.id),
              roomNumber: contract.rooms!.room_number,
              roommates: activeRoommates,
            };
          });

        if (!signal.aborted) {
          setGroups(roommateGroups);
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === "AbortError"
        ) {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải danh sách người ở cùng."
        );
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [session?.user?.id]
  );

  useEffect(() => {
    if (sessionStatus === "loading") return;

    if (!session?.user?.id) {
      setGroups([]);
      setLoading(false);
      setError("Vui lòng đăng nhập để xem thông tin người ở cùng.");
      return;
    }

    const controller = new AbortController();

    void fetchRoommates(controller.signal);

    return () => controller.abort();
  }, [session?.user?.id, sessionStatus, fetchRoommates, reloadKey]);

  // Đang tải dữ liệu.
  if (sessionStatus === "loading" || loading) {
    return (
      <div className="flex min-h-[350px] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">
          Đang tải thông tin người ở cùng...
        </p>
      </div>
    );
  }

  // Có lỗi khi tải dữ liệu.
  if (error) {
    return (
      <div className="mx-auto mt-5 max-w-5xl rounded-xl border border-red-200 bg-red-50 p-5">
        <p className="text-sm text-red-600">{error}</p>

        <button
          type="button"
          onClick={() => setReloadKey((value) => value + 1)}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-100"
        >
          <RefreshCw className="h-4 w-4" />
          Thử tải lại
        </button>
      </div>
    );
  }

  const totalRoommates = groups.reduce(
    (total, group) => total + group.roommates.length,
    0
  );

  return (
    <div className="mx-auto mt-5 flex w-full max-w-5xl flex-col gap-6 pb-10">
      {/* HEADER */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <House size={16} />

        <Link
          href="/tenant/dashboard"
          className="hover:text-blue-600 hover:underline"
        >
          Xóm Cũ
        </Link>

        <ChevronRight size={14} />

        <span className="text-blue-600">Người ở cùng</span>
      </div>

      {/* TITLE */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Người ở cùng phòng
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Danh sách những người đang cùng thuê phòng với bạn.
        </p>
      </div>

      {/* SUMMARY */}
      {groups.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <House className="h-5 w-5" />
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Phòng đang thuê
              </p>
              <p className="text-xl font-bold">{groups.length}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="h-5 w-5" />
            </div>

            <div>
              <p className="text-sm text-muted-foreground">
                Tổng người ở cùng
              </p>
              <p className="text-xl font-bold">{totalRoommates}</p>
            </div>
          </div>
        </div>
      )}

      {/* NO ACTIVE CONTRACT */}
      {groups.length === 0 ? (
        <div className="flex min-h-[250px] flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center">
          <House className="mb-3 h-10 w-10 text-muted-foreground" />

          <h2 className="font-semibold">
            Bạn chưa có hợp đồng đang hiệu lực
          </h2>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Danh sách người ở cùng sẽ xuất hiện khi bạn có hợp đồng thuê
            phòng đang hiệu lực.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section
              key={group.contractId}
              className="overflow-hidden rounded-xl border bg-card"
            >
              {/* CONTRACT HEADER */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b bg-slate-50/70 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <House className="h-5 w-5" />
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Phòng đang thuê
                    </p>

                    <h2 className="font-semibold">
                      Phòng {group.roomNumber}
                    </h2>
                  </div>
                </div>

                <div className="text-sm">
                  <p className="text-xs text-muted-foreground">
                    Mã hợp đồng
                  </p>

                  <p className="font-medium">
                    {group.contractNumber}
                  </p>
                </div>
              </div>

              {/* ROOMMATES */}
              <div className="p-4">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-semibold">
                    Danh sách người ở cùng
                  </h3>

                  <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                    {group.roommates.length} người
                  </span>
                </div>

                {group.roommates.length === 0 ? (
                  <div className="rounded-lg border border-dashed p-6 text-center">
                    <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />

                    <p className="font-medium text-slate-700">
                      Chưa có người ở cùng
                    </p>

                    <p className="mt-1 text-sm text-muted-foreground">
                      Bạn là người thuê duy nhất được ghi nhận trong hợp đồng này.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {group.roommates.map((roommate) => (
                      <div
                        key={roommate.id}
                        className="rounded-xl border p-4"
                      >
                        <div className="flex items-start gap-4">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <UserRound className="h-6 w-6" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <h4 className="truncate font-semibold">
                              {roommate.profiles?.full_name ?? "Người thuê"}
                            </h4>

                            <span
                              className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                                roommate.role === "REPRESENTATIVE"
                                  ? "bg-blue-100 text-blue-700"
                                  : "bg-gray-100 text-gray-700"
                              }`}
                            >
                              {roommate.role === "REPRESENTATIVE"
                                ? "Người đại diện hợp đồng"
                                : "Thành viên"}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center gap-2 border-t pt-3 text-sm text-muted-foreground">
                          <CalendarDays className="h-4 w-4 shrink-0" />

                          <span>
                            Tham gia hợp đồng:{" "}
                            {formatDate(roommate.joined_at)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* PRIVACY NOTE */}
      <p className="text-xs text-muted-foreground">
        Vì lý do bảo mật, trang này chỉ hiển thị tên, vai trò và ngày tham
        gia hợp đồng. Thông tin liên hệ và thông tin cá nhân riêng tư của
        người khác không được hiển thị.
      </p>
    </div>
  );
}
