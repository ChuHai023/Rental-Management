"use client";

import { CldUploadWidget } from "next-cloudinary";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  House,
  ImagePlus,
  Loader2,
  Pencil,
  Save,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

import { Button } from "@/components/ui/button";

import {
  IncidentPriority,
  IncidentStatus,
  TenantIncident,
} from "@/lib/types/tenant-asset-incident.type";

// ==============================
// CONFIG
// ==============================

const STATUS_CONFIG: Record<
  IncidentStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Chờ xử lý",
    className: "bg-amber-100 text-amber-700",
  },
  IN_PROGRESS: {
    label: "Đang xử lý",
    className: "bg-blue-100 text-blue-700",
  },
  RESOLVED: {
    label: "Đã giải quyết",
    className: "bg-green-100 text-green-700",
  },
  REJECTED: {
    label: "Đã từ chối",
    className: "bg-red-100 text-red-700",
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "bg-gray-100 text-gray-600",
  },
};

const PRIORITY_CONFIG: Record<
  IncidentPriority,
  { label: string; className: string }
> = {
  LOW: {
    label: "Thấp",
    className: "bg-gray-100 text-gray-700",
  },
  MEDIUM: {
    label: "Trung bình",
    className: "bg-blue-100 text-blue-700",
  },
  HIGH: {
    label: "Cao",
    className: "bg-orange-100 text-orange-700",
  },
  URGENT: {
    label: "Khẩn cấp",
    className: "bg-red-100 text-red-700",
  },
};

// ==============================
// TYPES
// ==============================

type IncidentForm = {
  title: string;
  description: string;
  priority: IncidentPriority;
};

type IncidentWithReporter = TenantIncident & {
  users?: {
    id: string | number;
  };
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data?: T | { data?: T };
};

// ==============================
// HELPERS
// ==============================

function unwrapData<T>(result: ApiResponse<T>): T {
  const data = result.data;

  if (data && typeof data === "object" && "data" in data) {
    return (data as { data?: T }).data as T;
  }

  return data as T;
}

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

// ==============================
// PAGE
// ==============================

export default function TenantIncidentDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const router = useRouter();

  // ------------------------------
  // INCIDENT DATA
  // ------------------------------

  const [incident, setIncident] = useState<IncidentWithReporter | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ------------------------------
  // CURRENT USER
  // ------------------------------

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // ------------------------------
  // WITHDRAW
  // ------------------------------

  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState("");

  // ------------------------------
  // EDIT
  // ------------------------------

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editError, setEditError] = useState("");
  const [editSuccess, setEditSuccess] = useState("");

  const [form, setForm] = useState<IncidentForm>({
    title: "",
    description: "",
    priority: "MEDIUM",
  });

  // Danh sách ảnh trong biểu mẫu chỉnh sửa
  const [imageUrls, setImageUrls] = useState<string[]>([]);

  // ------------------------------
  // GET CURRENT SESSION
  // ------------------------------

  useEffect(() => {
    let active = true;

    async function fetchSession() {
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
        });

        if (!response.ok) return;

        const session = await response.json();

        if (active && session?.user?.id) {
          setCurrentUserId(String(session.user.id));
        }
      } catch (error) {
        console.error("Fetch session error:", error);
      }
    }

    void fetchSession();

    return () => {
      active = false;
    };
  }, []);

  // ------------------------------
  // GET INCIDENT DETAIL
  // ------------------------------

  const fetchIncident = useCallback(
    async (signal: AbortSignal) => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`/api/public/incidents/${id}`, {
          method: "GET",
          cache: "no-store",
          signal,
        });

        const result: ApiResponse<IncidentWithReporter> = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Không thể tải chi tiết sự cố.");
        }

        const data = unwrapData(result);

        setIncident(data);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        setError(
          err instanceof Error ? err.message : "Đã xảy ra lỗi khi tải sự cố.",
        );
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [id],
  );

  useEffect(() => {
    const controller = new AbortController();

    void fetchIncident(controller.signal);

    return () => controller.abort();
  }, [fetchIncident]);

  // ------------------------------
  // PERMISSION
  // ------------------------------

  const isReporter =
    !!incident &&
    !!currentUserId &&
    String(incident.users?.id) === currentUserId;

  const canModify = incident?.status === "PENDING" && isReporter;

  // ------------------------------
  // START EDITING
  // ------------------------------

  const handleStartEditing = () => {
    if (!incident || !canModify) return;

    setForm({
      title: incident.title,
      description: incident.description,
      priority: incident.priority,
    });

    // Lấy danh sách ảnh hiện tại
    setImageUrls([...(incident.image_urls ?? [])]);

    setEditError("");
    setEditSuccess("");
    setEditing(true);
  };

  // ------------------------------
  // CANCEL EDITING
  // ------------------------------

  const handleCancelEditing = () => {
    setEditing(false);
    setEditError("");
    setEditSuccess("");

    // Không thay đổi incident gốc khi hủy
    setImageUrls([]);
  };

  // ------------------------------
  // FORM CHANGE
  // ------------------------------

  const handleFormChange = (field: keyof IncidentForm, value: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // ------------------------------
  // REMOVE IMAGE
  // ------------------------------

  const handleRemoveImage = (url: string) => {
    setImageUrls((prev) => prev.filter((item) => item !== url));
  };

  // ------------------------------
  // ADD IMAGE
  // ------------------------------

  const handleAddImage = (url: string) => {
    setImageUrls((prev) => {
      if (prev.includes(url)) return prev;

      if (prev.length >= 10) {
        setEditError("Chỉ được tải lên tối đa 10 hình ảnh.");
        return prev;
      }

      return [...prev, url];
    });

    setEditError("");
  };

  // ------------------------------
  // UPDATE INCIDENT
  // ------------------------------

  const handleUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!incident || !canModify) {
      setEditError("Bạn không có quyền cập nhật báo cáo này.");
      return;
    }

    if (!form.title.trim()) {
      setEditError("Vui lòng nhập tiêu đề sự cố.");
      return;
    }

    if (!form.description.trim()) {
      setEditError("Vui lòng nhập mô tả sự cố.");
      return;
    }

    if (imageUrls.length > 10) {
      setEditError("Chỉ được sử dụng tối đa 10 hình ảnh.");
      return;
    }

    try {
      setSaving(true);
      setEditError("");
      setEditSuccess("");

      const response = await fetch(`/api/tenant/incidents/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: form.title.trim(),
          description: form.description.trim(),
          priority: form.priority,
          image_urls: imageUrls,
        }),
      });

      const result: ApiResponse<IncidentWithReporter> = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể cập nhật báo cáo sự cố.");
      }

      const updatedIncident = unwrapData(result);

      setIncident(updatedIncident);
      setEditing(false);
      setImageUrls([]);

      setEditSuccess("Cập nhật báo cáo sự cố thành công.");
    } catch (error) {
      setEditError(
        error instanceof Error
          ? error.message
          : "Đã xảy ra lỗi khi cập nhật báo cáo.",
      );
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------
  // WITHDRAW INCIDENT
  // ------------------------------

  const handleWithdraw = async () => {
    try {
      setWithdrawing(true);
      setWithdrawError("");

      const response = await fetch(`/api/tenant/incidents/${id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể thu hồi báo cáo sự cố.");
      }

      router.push("/tenant/reports/incidents");
    } catch (error) {
      setWithdrawError(
        error instanceof Error
          ? error.message
          : "Đã xảy ra lỗi khi thu hồi báo cáo.",
      );
    } finally {
      setWithdrawing(false);
    }
  };

  // ==============================
  // LOADING
  // ==============================

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[300px] max-w-6xl flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />

        <p className="text-sm text-muted-foreground">
          Đang tải chi tiết sự cố...
        </p>
      </div>
    );
  }

  // ==============================
  // ERROR
  // ==============================

  if (error || !incident) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 py-8">
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-600">
          <AlertCircle className="h-5 w-5 shrink-0" />

          {error || "Không tìm thấy báo cáo sự cố."}
        </div>

        <Link href="/tenant/reports/incidents">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Quay lại danh sách
          </Button>
        </Link>
      </div>
    );
  }

  // ==============================
  // DATA
  // ==============================

  const status = STATUS_CONFIG[incident.status];
  const priority = PRIORITY_CONFIG[incident.priority];

  const updates = [...(incident.asset_incident_updates ?? [])].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  // ==============================
  // RENDER
  // ==============================

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-10">
      {/* ================================== */}
      {/* HEADER */}
      {/* ================================== */}

      <div className="mt-5 space-y-2">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <House size={16} />

          <Link href="/tenant/dashboard" className="hover:text-blue-600">
            Xóm Cũ
          </Link>

          <ChevronRight size={14} />

          <Link
            href="/tenant/reports/incidents"
            className="hover:text-blue-600"
          >
            Báo cáo sự cố
          </Link>

          <ChevronRight size={14} />

          <span className="text-blue-600">Chi tiết</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Chi tiết báo cáo sự cố
            </h1>

            <p className="mt-1 text-sm text-muted-foreground">
              Theo dõi thông tin và tiến độ xử lý báo cáo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* EDIT BUTTON */}

            {canModify && !editing && (
              <>
                <Button variant="outline" onClick={handleStartEditing}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Chỉnh sửa
                </Button>

                {/* WITHDRAW BUTTON */}

                <AlertDialog>
                  <AlertDialogTrigger
                    render={
                      <Button variant="destructive">
                        <Trash2 className="mr-2 h-4 w-4" />
                        Thu hồi báo cáo
                      </Button>
                    }
                  />

                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle className="font-bold text-red-600">
                        Xác nhận thu hồi báo cáo?
                      </AlertDialogTitle>

                      <AlertDialogDescription>
                        <div className="space-y-3 text-sm">
                          <p>
                            Bạn có chắc chắn muốn thu hồi báo cáo sự cố này
                            không?
                          </p>

                          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">
                            <p>
                              Mã báo cáo: <strong>#{incident.id}</strong>
                            </p>

                            <p className="mt-1">
                              Tiêu đề: <strong>{incident.title}</strong>
                            </p>
                          </div>

                          <p className="font-semibold text-red-600">
                            Báo cáo và lịch sử xử lý liên quan sẽ bị xóa. Hành
                            động này không thể hoàn tác.
                          </p>

                          {withdrawError && (
                            <p className="font-semibold text-red-600">
                              {withdrawError}
                            </p>
                          )}
                        </div>
                      </AlertDialogDescription>
                    </AlertDialogHeader>

                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={withdrawing}>
                        Hủy
                      </AlertDialogCancel>

                      <AlertDialogAction
                        onClick={(event) => {
                          event.preventDefault();
                          void handleWithdraw();
                        }}
                        disabled={withdrawing}
                        className="bg-red-600 text-white hover:bg-red-700"
                      >
                        {withdrawing ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Đang thu hồi...
                          </>
                        ) : (
                          "Xác nhận thu hồi"
                        )}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}

            <Link href="/tenant/reports/incidents">
              <Button variant="outline">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Quay lại
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* ================================== */}
      {/* SUCCESS MESSAGE */}
      {/* ================================== */}

      {editSuccess && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          {editSuccess}
        </div>
      )}

      {/* ================================== */}
      {/* EDIT FORM */}
      {/* ================================== */}

      {editing && (
        <form
          onSubmit={handleUpdate}
          className="space-y-5 rounded-xl border border-blue-200 bg-card p-5 sm:p-6"
        >
          {/* FORM HEADER */}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Chỉnh sửa báo cáo sự cố</h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Bạn chỉ có thể chỉnh sửa khi báo cáo chưa được tiếp nhận xử lý.
              </p>
            </div>

            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700">
              Chờ xử lý
            </span>
          </div>

          {/* ERROR */}

          {editError && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              <AlertCircle className="h-5 w-5 shrink-0" />
              {editError}
            </div>
          )}

          {/* TITLE */}

          <div className="space-y-2">
            <label className="text-sm font-medium">
              Tiêu đề sự cố <span className="text-red-500">*</span>
            </label>

            <input
              type="text"
              value={form.title}
              onChange={(event) =>
                handleFormChange("title", event.target.value)
              }
              maxLength={255}
              required
              placeholder="Nhập tiêu đề sự cố"
              disabled={saving}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            />

            <p className="text-right text-xs text-muted-foreground">
              {form.title.length}/255 ký tự
            </p>
          </div>

          {/* DESCRIPTION */}

          <div className="space-y-2">
            <label className="text-sm font-medium">
              Mô tả sự cố <span className="text-red-500">*</span>
            </label>

            <textarea
              value={form.description}
              onChange={(event) =>
                handleFormChange("description", event.target.value)
              }
              maxLength={5000}
              required
              rows={5}
              disabled={saving}
              placeholder="Mô tả chi tiết tình trạng sự cố..."
              className="w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            />

            <p className="text-right text-xs text-muted-foreground">
              {form.description.length}/5000 ký tự
            </p>
          </div>

          {/* PRIORITY */}

          <div className="space-y-2">
            <label className="text-sm font-medium">Mức độ ưu tiên</label>

            <select
              value={form.priority}
              onChange={(event) =>
                handleFormChange("priority", event.target.value)
              }
              disabled={saving}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="LOW">Thấp</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="HIGH">Cao</option>
              <option value="URGENT">Khẩn cấp</option>
            </select>
          </div>

          {/* ================================== */}
          {/* IMAGE UPLOAD */}
          {/* ================================== */}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm font-medium">
                <ImagePlus className="h-4 w-4" />
                Hình ảnh minh chứng
              </label>

              <span className="text-xs text-muted-foreground">
                {imageUrls.length}/10 ảnh
              </span>
            </div>

            {/* CLOUDINARY UPLOAD */}

            {imageUrls.length < 10 && (
              <CldUploadWidget
                config={{
                  cloud: {
                    cloudName: "tpreemmc",
                  },
                }}
                uploadPreset={process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!}
                options={{
                  sources: ["local"],
                  multiple: true,
                  maxFiles: 10 - imageUrls.length,
                  resourceType: "image",
                  clientAllowedFormats: ["jpg", "jpeg", "png", "webp"],
                  maxFileSize: 5_000_000,
                }}
                onSuccess={(result) => {
                  if (
                    typeof result.info !== "string" &&
                    result.info?.secure_url
                  ) {
                    handleAddImage(result.info.secure_url);
                  }
                }}
                onError={(uploadError) => {
                  console.error("Cloudinary upload error:", uploadError);

                  setEditError("Tải ảnh thất bại. Vui lòng thử lại.");
                }}
              >
                {({ open }) => (
                  <button
                    type="button"
                    onClick={() => open()}
                    disabled={saving}
                    className="flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition hover:border-primary hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Upload className="mb-2 h-8 w-8 text-muted-foreground" />

                    <p className="text-sm font-medium">
                      Thêm hình ảnh minh chứng
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      PNG, JPG hoặc WEBP · Tối đa 5MB/ảnh
                    </p>
                  </button>
                )}
              </CldUploadWidget>
            )}

            {/* IMAGE PREVIEW */}

            {imageUrls.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {imageUrls.map((url, index) => (
                  <div
                    key={`${url}-${index}`}
                    className="relative overflow-hidden rounded-xl border bg-muted/20 p-2"
                  >
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-36 items-center justify-center"
                    >
                      <img
                        src={url}
                        alt={`Ảnh minh chứng ${index + 1}`}
                        className="max-h-full max-w-full rounded-md object-contain"
                      />
                    </a>

                    {/* REMOVE IMAGE */}

                    <button
                      type="button"
                      onClick={() => handleRemoveImage(url)}
                      disabled={saving}
                      aria-label={`Xóa ảnh ${index + 1}`}
                      className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <X className="h-4 w-4" />
                    </button>

                    <p className="mt-2 truncate text-center text-xs text-muted-foreground">
                      Hình ảnh {index + 1}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <ImagePlus className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />

                <p className="text-sm text-muted-foreground">
                  Chưa có hình ảnh minh chứng.
                </p>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Bạn có thể thêm hoặc xóa ảnh trước khi lưu. Những thay đổi chỉ
              được cập nhật vào báo cáo sau khi nhấn Lưu thay đổi.
            </p>
          </div>

          {/* FORM ACTIONS */}

          <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancelEditing}
              disabled={saving}
            >
              <X className="mr-2 h-4 w-4" />
              Hủy chỉnh sửa
            </Button>

            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Đang lưu...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Lưu thay đổi
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {/* ================================== */}
      {/* INCIDENT INFORMATION */}
      {/* ================================== */}

      <div className="rounded-xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold">{incident.title}</h2>

            <p className="text-sm text-muted-foreground">
              Mã báo cáo: #{incident.id}
            </p>
          </div>

          <span
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${status.className}`}
          >
            {status.label}
          </span>
        </div>

        {/* BASIC INFORMATION */}

        <div className="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Phòng</p>

            <p className="mt-1 font-medium">
              {incident.rental_contracts?.rooms?.room_number ?? "—"}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">Tài sản</p>

            <p className="mt-1 font-medium">
              {incident.room_assets?.name ?? "Sự cố chung"}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">Mức độ ưu tiên</p>

            <span
              className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${priority.className}`}
            >
              {priority.label}
            </span>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">Ngày gửi báo cáo</p>

            <p className="mt-1 font-medium">
              {formatDate(incident.created_at)}
            </p>
          </div>
        </div>

        {/* DESCRIPTION */}

        <div className="mt-5 border-t pt-5">
          <h3 className="font-semibold">Mô tả sự cố</h3>

          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
            {incident.description}
          </p>
        </div>

        {/* INCIDENT IMAGES */}

        {incident.image_urls?.length > 0 && (
          <div className="mt-5 border-t pt-5">
            <h3 className="mb-3 font-semibold">Hình ảnh minh chứng</h3>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {incident.image_urls.map((url, index) => (
                <a
                  key={`${url}-${index}`}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-40 items-center justify-center overflow-hidden rounded-lg border bg-muted/20 p-2"
                >
                  <img
                    src={url}
                    alt={`Ảnh sự cố ${index + 1}`}
                    className="max-h-full max-w-full rounded-md object-contain"
                  />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* RESOLUTION NOTE */}

        {incident.resolution_note && (
          <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4">
            <div className="flex items-center gap-2 font-semibold text-green-700">
              <CheckCircle2 className="h-5 w-5" />
              Ghi chú xử lý
            </div>

            <p className="mt-2 whitespace-pre-wrap text-sm text-green-800">
              {incident.resolution_note}
            </p>

            {incident.resolved_at && (
              <p className="mt-2 text-xs text-green-700">
                Thời gian giải quyết: {formatDate(incident.resolved_at)}
              </p>
            )}
          </div>
        )}
      </div>

      {/* ================================== */}
      {/* INCIDENT HISTORY */}
      {/* ================================== */}

      <div className="rounded-xl border bg-card p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary" />

          <h2 className="font-semibold">Lịch sử xử lý</h2>
        </div>

        {updates.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center">
            <Clock className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />

            <p className="text-sm text-muted-foreground">
              Chưa có cập nhật xử lý.
            </p>
          </div>
        ) : (
          <div className="relative space-y-5">
            {updates.map((update, index) => {
              const updateStatus = STATUS_CONFIG[update.new_status];

              const updatedByName =
                update.admins?.profiles?.full_name ||
                update.admins?.email ||
                update.users?.profiles?.full_name ||
                update.users?.email ||
                "Không xác định";

              const updatedByRole = update.admins
                ? "Quản trị viên"
                : update.users
                  ? "Người thuê"
                  : "";

              return (
                <div key={update.id} className="relative flex gap-4">
                  <div className="relative flex flex-col items-center">
                    <div className="z-10 flex h-9 w-9 items-center justify-center rounded-full border bg-background">
                      {update.new_status === "RESOLVED" ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                      ) : (
                        <Clock className="h-5 w-5 text-primary" />
                      )}
                    </div>

                    {index !== updates.length - 1 && (
                      <div className="absolute top-9 h-full w-px bg-border" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2 pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${updateStatus.className}`}
                      >
                        {updateStatus.label}
                      </span>

                      <span className="text-xs text-muted-foreground">
                        {formatDate(update.created_at)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <UserRound className="h-4 w-4" />

                      <span className="font-medium text-foreground">
                        {updatedByName}
                      </span>

                      {updatedByRole && (
                        <span className="text-xs">({updatedByRole})</span>
                      )}
                    </div>

                    {update.note && (
                      <p className="whitespace-pre-wrap text-sm text-foreground">
                        {update.note}
                      </p>
                    )}

                    {update.image_urls?.length > 0 && (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {update.image_urls.map((url, imageIndex) => (
                          <a
                            key={`${url}-${imageIndex}`}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex h-32 items-center justify-center overflow-hidden rounded-lg border bg-muted/20 p-2"
                          >
                            <img
                              src={url}
                              alt="Ảnh cập nhật xử lý"
                              className="max-h-full max-w-full object-contain"
                            />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
