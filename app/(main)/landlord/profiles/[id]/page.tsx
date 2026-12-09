
"use client";

import {
  ArrowLeft,
  CalendarDays,
  CircleCheck,
  Clock,
  CreditCard,
  Loader2,
  LoaderCircle,
  Lock,
  Mail,
  MapPin,
  Phone,
  Unlock,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { ProfileWithUserV2 } from "@/lib/api/repositories/profiles/profiles.repository";

import {
  getProvinces,
  getWards,
  type Province,
  type Ward,
} from "@/lib/utils/administrative-units";

import { toast } from "sonner";

type ConfirmAction = "ACTIVATE_EMAIL" | "LOCK" | "UNLOCK";

const format = {
  date: (date: Date | string | null | undefined) => {
    if (!date) return "Chưa cập nhật";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Chưa cập nhật";
    }

    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(parsedDate);
  },
};

const accountStatusLabels: Record<string, string> = {
  ACTIVE: "Đã kích hoạt",
  INACTIVE: "Chưa kích hoạt",
  LOCKED: "Đã khóa",
};

const getRoleLabel = (role?: string | null) => {
  switch (role) {
    case "TENANT":
      return "Người thuê";
    case "LANDLORD":
      return "Quản trị viên";
    default:
      return "Chưa xác định vai trò";
  }
};

function StatusBadge({
  status,
  labels,
}: {
  status: string;
  labels: Record<string, string>;
}) {
  const color =
    status === "ACTIVE" || status === "AVAILABLE"
      ? "bg-green-50 text-green-700 ring-green-600/20"
      : status === "OCCUPIED" ||
          status === "EXPIRED" ||
          status === "INACTIVE"
        ? "bg-orange-50 text-orange-700 ring-orange-600/20"
        : status === "LOCKED" ||
            status === "TERMINATED" ||
            status === "MAINTENANCE"
          ? "bg-red-50 text-red-700 ring-red-600/20"
          : "bg-gray-100 text-gray-700 ring-gray-500/20";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${color}`}
    >
      {labels[status] ?? status}
    </span>
  );
}

function InfoItem({
  label,
  value,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-2 text-sm text-gray-500">
        {icon}
        {label}
      </p>

      <div className="mt-1.5 break-words font-medium text-gray-900">
        {value || "Chưa cập nhật"}
      </div>
    </div>
  );
}

function SectionCard({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-start gap-3 border-b border-gray-100 p-4 sm:p-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          {icon}
        </div>

        <div>
          <h2 className="font-bold text-gray-900">{title}</h2>

          {description && (
            <p className="mt-1 text-sm text-gray-500">{description}</p>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export default function ProfileDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const profileId = params.id;

  const [profile, setProfile] = useState<ProfileWithUserV2 | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [provinces, setProvinces] = useState<Province[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);

  const [sendingActivation, setSendingActivation] = useState(false);
  const [processingStatus, setProcessingStatus] = useState(false);

  const [confirmAction, setConfirmAction] =
    useState<ConfirmAction | null>(null);

  // Tải danh sách tỉnh/thành phố.
  useEffect(() => {
    let cancelled = false;

    const loadProvinces = async () => {
      try {
        const data = await getProvinces();

        if (!cancelled) {
          setProvinces(data);
        }
      } catch (err) {
        console.error("Lỗi tải tỉnh/thành phố:", err);
      }
    };

    void loadProvinces();

    return () => {
      cancelled = true;
    };
  }, []);

  // Lấy thông tin hồ sơ.
  useEffect(() => {
    if (!profileId) return;

    let cancelled = false;

    const fetchProfile = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(
          `/api/landlord/profiles/${encodeURIComponent(profileId)}`,
          {
            method: "GET",
            cache: "no-store",
          },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Không thể lấy thông tin hồ sơ.");
        }

        if (!cancelled) {
          setProfile(result.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Đã xảy ra lỗi khi tải thông tin hồ sơ.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void fetchProfile();

    return () => {
      cancelled = true;
    };
  }, [profileId]);

  // Tải phường/xã theo tỉnh/thành phố.
  useEffect(() => {
    if (!profile?.province_code) {
      setWards([]);
      return;
    }

    let cancelled = false;

    const loadWards = async () => {
      try {
        const data = await getWards(Number(profile.province_code));

        if (!cancelled) {
          setWards(data);
        }
      } catch (err) {
        console.error("Lỗi tải phường/xã:", err);

        if (!cancelled) {
          setWards([]);
        }
      }
    };

    void loadWards();

    return () => {
      cancelled = true;
    };
  }, [profile?.province_code]);

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-2 text-gray-500">
        <LoaderCircle className="h-5 w-5 animate-spin" />
        Đang tải thông tin hồ sơ...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="space-y-4 p-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-blue-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại danh sách
        </button>

        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
          {error || "Không tìm thấy thông tin hồ sơ."}
        </div>
      </div>
    );
  }

  // Xác định loại tài khoản liên kết với hồ sơ.
  const user = profile.users;
  const admin = profile.admins;

  const isAdmin = !!admin;
  const isTenant = !!user;

  // Tài khoản có thể thuộc users hoặc admins.
  const account = admin ?? user;

  const provinceName =
    provinces.find((item) => item.code === Number(profile.province_code))
      ?.name ?? (profile.province_code ? "Chưa xác định" : "Chưa cập nhật");

  const wardName =
    wards.find((item) => item.code === Number(profile.ward_code))?.name ??
    (profile.ward_code ? "Chưa xác định" : "Chưa cập nhật");

  // Hợp đồng chỉ áp dụng cho người thuê.
  const contractTenants = profile.contract_tenants ?? [];

  const activeTenantContracts = contractTenants
    .filter(
      (item) =>
        item.status === "ACTIVE" &&
        item.rental_contracts?.status === "ACTIVE",
    )
    .sort(
      (a, b) =>
        new Date(b.joined_at).getTime() -
        new Date(a.joined_at).getTime(),
    );

  const currentContract = activeTenantContracts[0]?.rental_contracts ?? null;
  const currentRoom = currentContract?.rooms ?? null;

    const handleSendActivationEmail = async () => {
      if (!account?.id || sendingActivation) return;

      try {
        setSendingActivation(true);

        const response = await fetch("/api/auth/active-user", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            isAdmin
              ? {
                  accountType: "ADMIN",
                  adminId: String(account.id),
                }
              : {
                  accountType: "TENANT",
                  userId: String(account.id),
                },
          ),
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Không thể gửi email kích hoạt tài khoản.",
          );
        }

        toast.success(
          result.message || "Đã gửi email kích hoạt tài khoản thành công.",
        );
      } catch (err) {
        console.error("Lỗi gửi email kích hoạt:", err);

        toast.error(
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi gửi email kích hoạt.",
        );
      } finally {
        setSendingActivation(false);
      }
    };

  
  const handleToggleAccountStatus = async () => {
    if (!account || processingStatus) return;

    const nextStatus = account.status === "ACTIVE" ? "LOCKED" : "ACTIVE";

    try {
      setProcessingStatus(true);

      const endpoint = isAdmin
        ? `/api/landlord/profiles/admin/${account.id}`
        : `/api/landlord/profiles/user/${account.id}`;

      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: nextStatus,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Không thể cập nhật trạng thái tài khoản.",
        );
      }

      setProfile((prev) => {
        if (!prev) return prev;

        if (isAdmin && prev.admins) {
          return {
            ...prev,
            admins: {
              ...prev.admins,
              status: nextStatus,
            },
          };
        }

        if (prev.users) {
          return {
            ...prev,
            users: {
              ...prev.users,
              status: nextStatus,
            },
          };
        }

        return prev;
      });

      toast.success(
        nextStatus === "LOCKED"
          ? "Khóa tài khoản thành công."
          : "Mở khóa tài khoản thành công.",
      );

      setConfirmAction(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Đã xảy ra lỗi khi cập nhật tài khoản.",
      );
    } finally {
      setProcessingStatus(false);
    }
  };


  const handleConfirmAction = async () => {
    if (!confirmAction) return;

    if (confirmAction === "ACTIVATE_EMAIL") {
      await handleSendActivationEmail();
      setConfirmAction(null);
      return;
    }

    await handleToggleAccountStatus();
  };

  const confirmDialogContent: Record<
    ConfirmAction,
    {
      title: string;
      description: string;
      confirmText: string;
    }
  > = {
    ACTIVATE_EMAIL: {
      title: "Gửi thư kích hoạt?",
      description: `Bạn có chắc chắn muốn gửi email kích hoạt tài khoản ${
        isAdmin ? "quản trị viên" : "người thuê"
      } này không?`,
      confirmText: "Gửi thư kích hoạt",
    },
    LOCK: {
      title: "Khóa tài khoản?",
      description:
        "Người dùng sẽ không thể đăng nhập khi tài khoản bị khóa. Bạn có chắc chắn muốn tiếp tục?",
      confirmText: "Khóa tài khoản",
    },
    UNLOCK: {
      title: "Mở khóa tài khoản?",
      description:
        "Bạn có chắc chắn muốn mở khóa tài khoản này và cho phép người dùng đăng nhập trở lại?",
      confirmText: "Mở khóa tài khoản",
    },
  };

  return (
    <div className="min-h-screen bg-gray-50 p-3 sm:p-4 md:p-5">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Tiêu đề */}
        <div>
          <Link
            href="/landlord/profiles"
            className="mb-2 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Danh sách hồ sơ
          </Link>

          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Chi tiết hồ sơ
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Thông tin cá nhân, tài khoản, phòng ở và hợp đồng liên quan.
          </p>
        </div>

        {/* Thông tin tổng quan */}
        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex min-w-0 items-center gap-4">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={`Ảnh đại diện ${profile.full_name}`}
                  className="h-20 w-20 shrink-0 rounded-full border-2 border-gray-100 object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-blue-100 text-2xl font-bold text-blue-700">
                  {profile.full_name?.charAt(0)?.toUpperCase() || "?"}
                </div>
              )}

              <div className="min-w-0">
                <h2 className="break-words text-xl font-bold text-gray-900">
                  {profile.full_name}
                </h2>

                <p className="mt-1 break-all text-sm text-gray-500">
                  {account?.email ?? "Chưa liên kết tài khoản"}
                </p>

                <div className="mt-2 flex flex-wrap gap-2">
                  {account ? (
                    <StatusBadge
                      status={account.status}
                      labels={accountStatusLabels}
                    />
                  ) : (
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600">
                      Chưa liên kết tài khoản
                    </span>
                  )}

                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                    {getRoleLabel(account?.role)}
                  </span>
                </div>
              </div>
            </div>

       {isTenant && (
          <div className="grid grid-cols-2 gap-2">
            {/* Danh sách hợp đồng */}
            <div className="min-w-0 rounded-xl bg-blue-50 p-3">
              <p className="text-xs text-blue-700">
                Hợp đồng đang thuê
              </p>

              <div className="mt-2 space-y-1.5">
                {activeTenantContracts.length > 0 ? (
                  activeTenantContracts.map((item) => {
                    const contract = item.rental_contracts;

                    if (!contract) return null;

                    return (
                      <Link
                        key={contract.id.toString()}
                        href={`/landlord/rental_contracts/${contract.id}`}
                        className="block break-all text-base font-bold text-blue-900 hover:underline"
                      >
                        {contract.contract_number}
                      </Link>
                    );
                  })
                ) : (
                  <p className="text-sm font-medium text-blue-900">
                    Chưa có hợp đồng
                  </p>
                )}
              </div>
            </div>

            {/* Danh sách phòng */}
            <div className="min-w-0 rounded-xl bg-violet-50 p-3">
              <p className="text-xs text-violet-600">
                Phòng đang ở
              </p>

              <div className="mt-2 space-y-1.5">
                {activeTenantContracts.length > 0 ? (
                  activeTenantContracts.map((item) => {
                    const room = item.rental_contracts?.rooms;

                    if (!room) return null;

                    return (
                      <Link
                        key={room.id.toString()}
                        href={`/landlord/rooms/${room.id}`}
                        className="block break-all text-base font-bold text-violet-900 hover:underline"
                      >
                        {room.room_number}
                      </Link>
                    );
                  })
                ) : (
                  <p className="text-sm font-medium text-violet-900">
                    Chưa có phòng
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
          </div>
        </section>

        {/* Thông tin cá nhân */}
        <SectionCard
          title="Thông tin cá nhân"
          description="Thông tin định danh và liên hệ của hồ sơ."
          icon={<UserRound className="h-5 w-5" />}
        >
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            <InfoItem label="Họ và tên" value={profile.full_name} />

            <InfoItem
              label="Số điện thoại"
              icon={<Phone className="h-4 w-4" />}
              value={profile.phone || "Chưa cập nhật"}
            />

            <InfoItem
              label="Số CCCD"
              icon={<CreditCard className="h-4 w-4" />}
              value={profile.identity_number || "Chưa cập nhật"}
            />

            <InfoItem
              label="Ngày sinh"
              icon={<CalendarDays className="h-4 w-4" />}
              value={format.date(profile.date_of_birth)}
            />

            <InfoItem
              label="Email"
              icon={<Mail className="h-4 w-4" />}
              value={account?.email || "Chưa cập nhật"}
            />

            <InfoItem label="ID hồ sơ" value={String(profile.id)} />
          </div>

          <div className="mt-6 border-t border-gray-100 pt-5">
            <h3 className="mb-4 font-semibold text-gray-900">
              Địa chỉ liên hệ
            </h3>

            <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
              <InfoItem
                label="Tỉnh / Thành phố"
                icon={<MapPin className="h-4 w-4" />}
                value={provinceName}
              />

              <InfoItem label="Phường / Xã" value={wardName} />

              <div className="sm:col-span-2">
                <InfoItem
                  label="Địa chỉ chi tiết"
                  value={profile.address_detail || "Chưa cập nhật"}
                />
              </div>
            </div>
          </div>
        </SectionCard>

        {/* Thông tin tài khoản */}
        <SectionCard
          title="Thông tin tài khoản"
          description="Trạng thái và hoạt động của tài khoản liên kết."
          icon={<Mail className="h-5 w-5" />}
        >
          {!account ? (
            <p className="text-sm text-gray-500">
              Hồ sơ này chưa liên kết với tài khoản.
            </p>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                <InfoItem
                  label="Email đăng nhập"
                  value={account.email}
                />

                <InfoItem
                  label="Loại tài khoản"
                  value={getRoleLabel(account.role)}
                />

                <InfoItem
                  label="Trạng thái tài khoản"
                  value={
                    <StatusBadge
                      status={account.status}
                      labels={accountStatusLabels}
                    />
                  }
                />

                <InfoItem
                  label="Ngày kích hoạt"
                  icon={<CircleCheck className="h-4 w-4" />}
                  value={format.date(account.activated_at)}
                />

                <InfoItem
                  label="Đăng nhập gần nhất"
                  icon={<Clock className="h-4 w-4" />}
                  value={format.date(account.last_login_at)}
                />

                <InfoItem
                  label="Ngày tạo tài khoản"
                  value={format.date(account.created_at)}
                />
              </div>

              {/* Các thao tác tài khoản */}
              <div className="flex flex-col gap-3 border-t pt-4">
              {/* Gửi email kích hoạt cho cả người thuê và quản trị viên */}
              {account?.status === "INACTIVE" && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-gray-500">
                    Tài khoản chưa được kích hoạt.
                  </p>

                  <Button
                    type="button"
                    onClick={() => setConfirmAction("ACTIVATE_EMAIL")}
                    disabled={sendingActivation}
                  >
                    <Mail className="mr-2 h-4 w-4" />
                    Gửi thư kích hoạt
                  </Button>
                </div>
              )}

              {/* Khóa và mở khóa tài khoản người thuê */}
             
                <div className="flex justify-end">
                  {account.status === "ACTIVE" && (
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => setConfirmAction("LOCK")}
                      disabled={processingStatus}
                    >
                      <Lock className="mr-2 h-4 w-4" />
                      Khóa tài khoản
                    </Button>
                  )}

                  {account.status === "LOCKED" && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setConfirmAction("UNLOCK")}
                      disabled={processingStatus}
                    >
                      <Unlock className="mr-2 h-4 w-4" />
                      Mở khóa tài khoản
                    </Button>
                  )}
                </div>
      
              </div>
            </div>
          )}
        </SectionCard>

        <p className="pb-3 text-center text-xs text-gray-400">
          Thông tin được hiển thị từ hồ sơ và dữ liệu tài khoản liên kết trong hệ thống.
        </p>
      </div>

      {/* Dialog xác nhận thao tác dành cho người thuê */}
      <Dialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open && !processingStatus && !sendingActivation) {
            setConfirmAction(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction
                ? confirmDialogContent[confirmAction].title
                : "Xác nhận thao tác"}
            </DialogTitle>

            <DialogDescription>
              {confirmAction
                ? confirmDialogContent[confirmAction].description
                : ""}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmAction(null)}
              disabled={processingStatus || sendingActivation}
            >
              Hủy
            </Button>

            <Button
              type="button"
              variant={confirmAction === "LOCK" ? "destructive" : "default"}
              onClick={handleConfirmAction}
              disabled={processingStatus || sendingActivation}
            >
              {processingStatus || sendingActivation ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Đang xử lý...
                </>
              ) : confirmAction ? (
                confirmDialogContent[confirmAction].confirmText
              ) : (
                "Xác nhận"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
