
"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CldUploadWidget } from "next-cloudinary";
import {
  AlertCircle,
  ChevronRight,
  House,
  Loader2,
  Upload,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  TenantAsset,
  IncidentPriority,
} from "@/lib/types/tenant-asset-incident.type";

function unwrapData<T>(result: any): T {
  return (result.data?.data ?? result.data) as T;
}

const PRIORITIES: {
  value: IncidentPriority;
  label: string;
}[] = [
  { value: "LOW", label: "Thấp" },
  { value: "MEDIUM", label: "Trung bình" },
  { value: "HIGH", label: "Cao" },
  { value: "URGENT", label: "Khẩn cấp" },
];

type ReportType = "asset" | "other";

type ContractInfo = {
  id: string;
  room_id: string;
  contract_number?: string | null;
  room_number?: string | null;
};

type TenantAssetWithRoom = TenantAsset & {
  room_id?: string | number | null;
  rooms?: { id?: string | number | null } | null;
};

export default function CreateTenantIncidentPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [contracts, setContracts] = useState<ContractInfo[]>([]);
  const [selectedContractId, setSelectedContractId] = useState("");

  const [assets, setAssets] = useState<TenantAsset[]>([]);
  const [assetId, setAssetId] = useState(
    searchParams.get("asset_id") ?? ""
  );

  const [reportType, setReportType] = useState<ReportType>("asset");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] =
    useState<IncidentPriority>("MEDIUM");
  const [imageUrls, setImageUrls] = useState<string[]>([]);

  const [loadingContracts, setLoadingContracts] = useState(true);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Lấy tất cả hợp đồng đang thuê
  useEffect(() => {
    const controller = new AbortController();

    async function fetchContracts() {
      try {
        setLoadingContracts(true);

        const response = await fetch(
          "/api/tenant/overnight-stays?page=1&limit=1",
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Không thể tải danh sách phòng đang thuê."
          );
        }

        const contractList = Array.isArray(result.data?.contracts)
          ? result.data.contracts
          : result.data?.contract?.id
            ? [result.data.contract]
            : [];

        const normalized: ContractInfo[] = contractList.map((item: any) => ({
          id: String(item.id),
          room_id: String(item.room_id ?? item.rooms?.id ?? ""),
          contract_number: item.contract_number ?? null,
          room_number: item.room_number ?? item.rooms?.room_number ?? null,
        }));

        console.table(
          normalized.map((item) => ({
            contract_id: item.id,
            room_id: item.room_id,
            room_number: item.room_number,
            contract_number: item.contract_number,
          }))
        );

        setContracts(normalized);
        setSelectedContractId((current) =>
          normalized.some((item) => item.id === current)
            ? current
            : normalized[0]?.id ?? ""
        );
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setContracts([]);
        setSelectedContractId("");
        setError(
          err instanceof Error
            ? err.message
            : "Không thể tải danh sách phòng đang thuê."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingContracts(false);
        }
      }
    }

    void fetchContracts();
    return () => controller.abort();
  }, []);

  // Tải tài sản và chỉ giữ tài sản thuộc phòng/hợp đồng đang chọn.
  useEffect(() => {
    if (!selectedContractId) {
      setAssets([]);
      setAssetId("");
      setLoadingAssets(false);
      return;
    }

    const selectedContract = contracts.find(
      (item) => item.id === selectedContractId
    );

    if (!selectedContract) {
      setAssets([]);
      setAssetId("");
      setLoadingAssets(false);
      return;
    }

    // Lưu room_id vào biến riêng để TypeScript giữ được kiểu sau khi
    // kiểm tra selectedContract, kể cả bên trong hàm bất đồng bộ.
    const selectedRoomId = selectedContract.room_id;
    const controller = new AbortController();

    async function fetchAssets() {
      try {
        setLoadingAssets(true);
        setAssets([]);
        setAssetId("");

        const response = await fetch("/api/tenant/assets", {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Không thể tải tài sản.");
        }

        // API có thể trả trực tiếp mảng hoặc bọc trong assets/items/data.
        // Không ép kiểu sang TenantAssetsResponse vì kiểu hiện tại không
        // khai báo thuộc tính assets.
        const payload = unwrapData<unknown>(result);
        let assetList: TenantAssetWithRoom[] = [];

        if (Array.isArray(payload)) {
          assetList = payload as TenantAssetWithRoom[];
        } else if (payload && typeof payload === "object") {
          const record = payload as {
            assets?: unknown;
            items?: unknown;
            data?: unknown;
          };
          const rows = Array.isArray(record.assets)
            ? record.assets
            : Array.isArray(record.items)
              ? record.items
              : Array.isArray(record.data)
                ? record.data
                : [];
          assetList = rows as TenantAssetWithRoom[];
        }

        const activeAssets: TenantAsset[] = assetList.filter(
          (asset: TenantAssetWithRoom) => {
            const assetRoomId = asset.room_id ?? asset.rooms?.id;
            return (
              asset.is_active &&
              selectedRoomId !== "" &&
              assetRoomId != null &&
              String(assetRoomId) === selectedRoomId
            );
          }
        );

        setAssets(activeAssets);

        const queryAssetId = searchParams.get("asset_id");
        if (
          queryAssetId &&
          activeAssets.some((asset) => String(asset.id) === queryAssetId)
        ) {
          setAssetId(queryAssetId);
          setReportType("asset");
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setAssets([]);
        setError(
          err instanceof Error
            ? err.message
            : "Không thể tải danh sách tài sản."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingAssets(false);
        }
      }
    }

    void fetchAssets();
    return () => controller.abort();
  }, [contracts, selectedContractId, searchParams]);

  // Chuyển loại hạng mục báo cáo
  const handleReportTypeChange = (type: ReportType) => {
    setReportType(type);
    setError("");

    if (type === "other") {
      setAssetId("");
    }
  };

  // Gửi báo cáo sự cố
  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setError("");

    if (!selectedContractId) {
      setError("Vui lòng chọn phòng cần báo cáo sự cố.");
      return;
    }

    if (reportType === "asset" && !assetId) {
      setError("Vui lòng chọn tài sản cần báo cáo.");
      return;
    }

    if (!title.trim()) {
      setError(
        reportType === "other"
          ? "Vui lòng nhập tên hạng mục cần báo cáo."
          : "Vui lòng nhập tiêu đề sự cố."
      );
      return;
    }

    if (title.trim().length > 255) {
      setError("Tiêu đề không được vượt quá 255 ký tự.");
      return;
    }

    if (!description.trim()) {
      setError("Vui lòng mô tả tình trạng sự cố.");
      return;
    }

    if (description.trim().length > 5000) {
      setError("Mô tả không được vượt quá 5000 ký tự.");
      return;
    }

    try {
      setSubmitting(true);

      const response = await fetch("/api/tenant/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contract_id: selectedContractId,
          asset_id: reportType === "asset" ? assetId : null,
          title: title.trim(),
          description: description.trim(),
          image_urls: imageUrls,
          priority,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Không thể gửi báo cáo."
        );
      }

      router.push("/tenant/reports/incidents");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi gửi báo cáo."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Xóa hình ảnh đã tải lên
  const removeImage = (url: string) => {
    setImageUrls((prev) => prev.filter((item) => item !== url));
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pb-10">
      {/* Tiêu đề và breadcrumb */}
      <div className="mt-5 space-y-2">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <House size={16} />

          <Link
            href="/tenant/dashboard"
            className="hover:text-blue-600"
          >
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

          <span className="text-blue-600">Tạo báo cáo</span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight">
          Báo cáo sự cố mới
        </h1>

        <p className="text-sm text-muted-foreground">
          Mô tả sự cố bạn gặp phải để chủ trọ có thể kiểm tra
          và xử lý.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border bg-card p-5 sm:p-6"
      >
        {/* Chọn phòng cần báo cáo */}
        <div className="space-y-2">
          <Label htmlFor="contract_id">Phòng xảy ra sự cố *</Label>

          {loadingContracts ? (
            <div className="flex items-center gap-2 rounded-md border p-3 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Đang tải danh sách phòng...
            </div>
          ) : contracts.length === 0 ? (
            <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
              Bạn hiện không có hợp đồng thuê đang hoạt động nên chưa thể gửi báo cáo sự cố.
            </div>
          ) : (
            <Select
              value={selectedContractId}
              onValueChange={(value) => {

                console.log("Hợp đồng vừa chọn:", value);
                console.log(
                  "Thông tin hợp đồng:",
                  contracts.find((item) => item.id === value)
                );
                
                setSelectedContractId(value ?? "");
                setAssetId("");
                setError("");
              }}
              disabled={submitting || loadingContracts}
            >
              <SelectTrigger id="contract_id" className="w-full">
                <SelectValue placeholder="Chọn phòng">
                  {(() => {
                    const selected = contracts.find(
                      (item) => item.id === selectedContractId
                    );
                    if (!selected) return "Chọn phòng";
                    return `Phòng ${selected.room_number || "Chưa có số phòng"}`;
                  })()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="min-w-[280px]">
                {contracts.map((contract) => (
                  <SelectItem key={contract.id} value={contract.id}>
                    Phòng {contract.room_number || "Chưa có số phòng"}
                    {contract.contract_number
                      ? ` — ${contract.contract_number}`
                      : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Loại hạng mục báo cáo */}
        <div className="space-y-3">
          <Label>Loại hạng mục cần báo cáo *</Label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleReportTypeChange("asset")}
              disabled={loadingAssets}
              aria-pressed={reportType === "asset"}
              className={`rounded-lg border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                reportType === "asset"
                  ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500 dark:bg-blue-950/30"
                  : "border-input hover:bg-muted/50"
              }`}
            >
              <p className="font-medium">
                Tài sản trong hệ thống
              </p>

              <p className="mt-1 text-sm text-muted-foreground">
                Máy lạnh, tủ lạnh, máy giặt, giường...
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleReportTypeChange("other")}
              aria-pressed={reportType === "other"}
              className={`rounded-lg border p-4 text-left transition-colors ${
                reportType === "other"
                  ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500 dark:bg-blue-950/30"
                  : "border-input hover:bg-muted/50"
              }`}
            >
              <p className="font-medium">
                Hạng mục khác
              </p>

              <p className="mt-1 text-sm text-muted-foreground">
                Kệ bếp, trần nhà, vách tường, cửa phòng...
              </p>
            </button>
          </div>
        </div>

        {/* Chọn tài sản trong hệ thống */}
        {reportType === "asset" && (
          <div className="space-y-2">
            <Label htmlFor="asset_id">
              Tài sản gặp sự cố *
            </Label>

            {loadingAssets ? (
              <div className="flex items-center gap-2 rounded-md border p-3 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang tải danh sách tài sản...
              </div>
            ) : assets.length === 0 ? (
              <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                Phòng hiện chưa có tài sản nào được quản lý.
                Bạn có thể chọn loại "Hạng mục khác" để gửi báo cáo.
              </div>
            ) : (
              <select
                id="asset_id"
                value={assetId}
                onChange={(event) => setAssetId(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                required
              >
                <option value="">-- Chọn tài sản --</option>

                {assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name} (Số lượng: {asset.quantity})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Thông tin hạng mục khác */}
        {reportType === "other" && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 text-sm text-blue-700 dark:border-blue-900 dark:bg-blue-950/20 dark:text-blue-300">
            Bạn có thể báo cáo các hạng mục không nằm trong
            danh sách tài sản được quản lý như kệ bếp, trần
            nhà, vách tường, sàn nhà, cửa phòng hoặc hệ thống
            điện nước.
          </div>
        )}

        {/* Tiêu đề sự cố */}
        <div className="space-y-2">
          <Label htmlFor="title">
            {reportType === "asset"
              ? "Tiêu đề sự cố *"
              : "Tên hạng mục / tiêu đề sự cố *"}
          </Label>

          <Input
            id="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={
              reportType === "asset"
                ? "Ví dụ: Máy lạnh không hoạt động"
                : "Ví dụ: Kệ bếp bị hỏng, trần nhà bị thấm nước..."
            }
            maxLength={255}
            required
          />
        </div>

        {/* Mô tả chi tiết */}
        <div className="space-y-2">
          <Label htmlFor="description">
            Mô tả chi tiết *
          </Label>

          <Textarea
            id="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Mô tả tình trạng, thời điểm phát hiện và thông tin liên quan..."
            maxLength={5000}
            rows={5}
            required
          />

          <p className="text-right text-xs text-muted-foreground">
            {description.length}/5000 ký tự
          </p>
        </div>

        {/* Mức độ ưu tiên */}
        <div className="space-y-2">
          <Label htmlFor="priority">
            Mức độ ưu tiên *
          </Label>

          <select
            id="priority"
            value={priority}
            onChange={(event) =>
              setPriority(
                event.target.value as IncidentPriority
              )
            }
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {PRIORITIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {/* Hình ảnh minh chứng */}
        <div className="space-y-3">
          <Label>Hình ảnh minh chứng</Label>

          <CldUploadWidget
            config={{
              cloud: {
                cloudName: "tpreemmc",
              },
            }}
            uploadPreset={
              process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!
            }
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
                const url = result.info.secure_url;

                setImageUrls((prev) =>
                  prev.includes(url) || prev.length >= 10
                    ? prev
                    : [...prev, url]
                );
              }
            }}
            onError={(uploadError) => {
              console.error(
                "Cloudinary upload error:",
                uploadError
              );

              setError("Tải ảnh thất bại. Vui lòng thử lại.");
            }}
          >
            {({ open }) => (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={imageUrls.length >= 10}
                onClick={() => open()}
              >
                <Upload className="mr-2 h-4 w-4" />
                Tải ảnh lên ({imageUrls.length}/10)
              </Button>
            )}
          </CldUploadWidget>

          {imageUrls.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {imageUrls.map((url) => (
                <div
                  key={url}
                  className="relative flex h-36 items-center justify-center overflow-hidden rounded-lg border bg-muted/20 p-2"
                >
                  <img
                    src={url}
                    alt="Ảnh minh chứng sự cố"
                    className="max-h-full max-w-full rounded-md object-contain"
                  />

                  <button
                    type="button"
                    onClick={() => removeImage(url)}
                    className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-white hover:bg-black"
                    aria-label="Xóa ảnh"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Hỗ trợ JPG, PNG, WEBP. Tối đa 10 ảnh,
            mỗi ảnh tối đa 5 MB.
          </p>
        </div>

        {/* Thông báo lỗi */}
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Nút thao tác */}
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Link href="/tenant/reports/incidents">
            <Button
              type="button"
              variant="outline"
              className="w-full"
            >
              Hủy
            </Button>
          </Link>

          <Button
            type="submit"
            disabled={submitting || loadingContracts || contracts.length === 0 || loadingAssets}
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Đang gửi...
              </>
            ) : (
              "Gửi báo cáo"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
