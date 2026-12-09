
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  House,
  Loader2,
  Package,
  RefreshCw,
  Wrench,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  TenantAsset,
  TenantAssetsResponse,
  AssetCondition,
} from "@/lib/types/tenant-asset-incident.type";

type AssetContract = TenantAssetsResponse["contracts"][number];

const CONDITION_CONFIG: Record<
  AssetCondition,
  { label: string; className: string }
> = {
  GOOD: {
    label: "Tốt",
    className: "bg-green-100 text-green-700",
  },
  DAMAGED: {
    label: "Bị hư hỏng",
    className: "bg-amber-100 text-amber-700",
  },
  UNDER_REPAIR: {
    label: "Đang sửa chữa",
    className: "bg-blue-100 text-blue-700",
  },
  BROKEN: {
    label: "Đã hỏng",
    className: "bg-red-100 text-red-700",
  },
};

function unwrapData<T>(result: any): T {
  return (result.data?.data ?? result.data) as T;
}

function AssetCard({ asset }: { asset: TenantAsset }) {
  const config = CONDITION_CONFIG[asset.condition];

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      {/* IMAGE */}
      <div className="flex h-48 items-center justify-center bg-muted/30 p-3">
        {asset.image_url ? (
          <img
            src={asset.image_url}
            alt={asset.name}
            className="h-full w-full rounded-lg object-contain"
          />
        ) : (
          <Package className="h-14 w-14 text-muted-foreground/40" />
        )}
      </div>

      {/* CONTENT */}
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="font-semibold">{asset.name}</h3>

          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${config.className}`}
          >
            {config.label}
          </span>
        </div>

        <p className="text-sm text-muted-foreground">
          Số lượng:{" "}
          <span className="font-medium text-foreground">
            {asset.quantity}
          </span>
        </p>

        {asset.description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {asset.description}
          </p>
        )}

        {asset.note && (
          <p className="rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
            Ghi chú: {asset.note}
          </p>
        )}

        <Link
          href={`/tenant/reports/incidents/create?asset_id=${encodeURIComponent(
            asset.id
          )}`}
          className="block"
        >
          <Button
            variant="outline"
            className="w-full"
            disabled={!asset.is_active}
          >
            <Wrench className="mr-2 h-4 w-4" />
            Báo cáo sự cố
          </Button>
        </Link>
      </div>
    </div>
  );
}

function RoomAssetSection({
  item,
}: {
  item: AssetContract;
}) {
  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      {/* ROOM HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b bg-muted/30 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <House className="h-5 w-5" />
          </div>

          <div>
            <p className="text-xs text-muted-foreground">
              Phòng đang thuê
            </p>

            <h2 className="font-semibold">
              Phòng {item.room.room_number}
            </h2>
          </div>
        </div>

        <div>
          <p className="text-xs text-muted-foreground">
            Mã hợp đồng
          </p>

          <p className="text-sm font-medium">
            {item.contract.contract_number}
          </p>
        </div>
      </div>

      {/* ASSETS */}
      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Danh sách tài sản</h3>

          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            {item.assets.length} loại tài sản
          </span>
        </div>

        {item.assets.length === 0 ? (
          <div className="flex min-h-[180px] flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center">
            <Package className="mb-3 h-9 w-9 text-muted-foreground" />

            <p className="font-medium">
              Phòng chưa có tài sản
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Hiện tại chưa có tài sản nào được ghi nhận cho phòng này.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {item.assets.map((asset) => (
              <AssetCard key={asset.id} asset={asset} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default function TenantAssetsPage() {
  const [contracts, setContracts] = useState<
    TenantAssetsResponse["contracts"]
  >([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const fetchAssets = useCallback(async (signal: AbortSignal) => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/tenant/assets", {
        method: "GET",
        cache: "no-store",
        signal,
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Không thể tải danh sách tài sản."
        );
      }

      const data = unwrapData<TenantAssetsResponse>(result);

      if (!signal.aborted) {
        setContracts(data.contracts ?? []);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi tải tài sản."
      );
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    void fetchAssets(controller.signal);

    return () => controller.abort();
  }, [fetchAssets, reloadKey]);

  // Thống kê tổng hợp từ tất cả phòng.
  const totalRooms = contracts.length;

  const totalAssetTypes = contracts.reduce(
    (total, item) => total + item.assets.length,
    0
  );

  const totalQuantity = contracts.reduce(
    (total, item) =>
      total +
      item.assets.reduce(
        (assetTotal, asset) => assetTotal + asset.quantity,
        0
      ),
    0
  );

  const activeAssetQuantity = contracts.reduce(
    (total, item) =>
      total +
      item.assets
        .filter((asset) => asset.is_active)
        .reduce((assetTotal, asset) => assetTotal + asset.quantity, 0),
    0
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-10">
      {/* HEADER */}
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

          <span className="text-blue-600">
            Tài sản phòng
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight">
          Tài sản phòng thuê
        </h1>

        <p className="text-sm text-muted-foreground">
          Danh sách tài sản được bàn giao và sử dụng trong các phòng
          bạn đang thuê.
        </p>
      </div>

      {/* LOADING */}
      {loading ? (
        <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-xl border">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />

          <p className="text-sm text-muted-foreground">
            Đang tải danh sách tài sản...
          </p>
        </div>
      ) : error ? (
        /* ERROR */
        <div className="rounded-xl border border-red-200 bg-red-50 p-5">
          <div className="flex items-center gap-2 text-sm text-red-600">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
          </div>

          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => setReloadKey((value) => value + 1)}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Thử tải lại
          </Button>
        </div>
      ) : (
        <>
          {/* STATISTICS */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border bg-card p-5">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <House className="h-4 w-4" />
                Phòng đang thuê
              </div>

              <p className="mt-2 text-2xl font-bold">
                {totalRooms}
              </p>
            </div>

            <div className="rounded-xl border bg-card p-5">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Package className="h-4 w-4" />
                Tổng loại tài sản
              </div>

              <p className="mt-2 text-2xl font-bold">
                {totalAssetTypes}
              </p>
            </div>

            <div className="rounded-xl border bg-card p-5">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Package className="h-4 w-4" />
                Tổng số lượng
              </div>

              <p className="mt-2 text-2xl font-bold">
                {totalQuantity}
              </p>
            </div>

            <div className="rounded-xl border bg-card p-5">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="h-4 w-4" />
                Số lượng đang hoạt động
              </div>

              <p className="mt-2 text-2xl font-bold text-green-600">
                {activeAssetQuantity}
              </p>
            </div>
          </div>

          {/* SECTION TITLE */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">
                Danh sách tài sản theo phòng
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Tài sản được phân loại theo từng hợp đồng thuê.
              </p>
            </div>

            <Link href="/tenant/reports/incidents">
              <Button variant="outline" size="sm">
                Báo cáo sự cố
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>

          {/* EMPTY */}
          {contracts.length === 0 ? (
            <div className="flex min-h-[250px] flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center">
              <Package className="mb-3 h-10 w-10 text-muted-foreground" />

              <h3 className="font-semibold">
                Chưa có tài sản phòng
              </h3>

              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Hiện tại chưa tìm thấy tài sản được ghi nhận trong
                các phòng bạn đang thuê.
              </p>
            </div>
          ) : (
            /* ASSETS BY ROOM */
            <div className="space-y-6">
              {contracts.map((item) => (
                <RoomAssetSection
                  key={item.contract.id}
                  item={item}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
