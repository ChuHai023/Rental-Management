"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  FileText,
  House,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Wallet,
  X,
} from "lucide-react";

type PaymentStatus =
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED";

type PaymentMethod = "CASH" | "BANK_TRANSFER" | "PAYOS";

type Payment = {
  id: string;
  invoice_id: string;
  amount: string;
  payment_method: PaymentMethod;
  status: PaymentStatus;
  transaction_ref: string | null;
  payment_date: string | null;
  proof_image_url: string | null;
  rejection_reason: string | null;
  note: string | null;
  created_at: string;
  updated_at?: string | null;
  processed_at?: string | null;
  payos_order_code?: string | null;
  created_by?: {
    id: string;
    email: string;
    full_name: string | null;
  } | null;
  processed_by?: {
    id: string;
    email: string;
    full_name: string | null;
  } | null;
  invoice: {
    invoice_number: string;
    billing_month: number;
    billing_year: number;
  } | null;
};

type PaymentHistoryResponse = {
  success: boolean;
  message?: string;
  data: {
    payments: Payment[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      total_pages: number;
    };
  };
};

const PAGE_SIZE = 10;

const formatMoney = (value: string | number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const formatDateOnly = (value: string | null) => {
  if (!value) return "—";

  // payment_date là ngày khai báo, không phải timestamp có giờ.
  const datePart = value.slice(0, 10);
  const [year, month, day] = datePart.split("-");
  if (!year || !month || !day) return "—";
  return `${day}/${month}/${year}`;
};

const formatDateTime = (value: string | null) => {
  if (!value) return "—";

  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
};

const paymentStatusLabels: Record<PaymentStatus, string> = {
  PENDING: "Chờ xác nhận",
  SUCCESS: "Thành công",
  FAILED: "Thất bại",
  CANCELLED: "Đã hủy",
  REFUNDED: "Đã hoàn tiền",
};

const paymentMethodLabels: Record<PaymentMethod, string> = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
  PAYOS: "PayOS",
};

const statusStyles: Record<PaymentStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  SUCCESS: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  FAILED: "bg-red-50 text-red-700 ring-1 ring-red-200",
  CANCELLED: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  REFUNDED: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
};

const getPeriodKey = (payment: Payment) => {
  if (!payment.invoice) return "";
  return `${payment.invoice.billing_year}-${String(
    payment.invoice.billing_month,
  ).padStart(2, "0")}`;
};

const formatPeriod = (key: string) => {
  if (!key) return "Không xác định kỳ";
  const [year, month] = key.split("-");
  return `Tháng ${month}/${year}`;
};

export default function TenantPaymentHistoryPage() {
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Bộ lọc frontend
  const [keyword, setKeyword] = useState("");
  const [period, setPeriod] = useState("");
  const [status, setStatus] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [page, setPage] = useState(1);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);

  const fetchPaymentHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const firstParams = new URLSearchParams({
        page: "1",
        limit: "100",
      });

      const firstResponse = await fetch(
        `/api/tenant/payment-history?${firstParams.toString()}`,
        { method: "GET", cache: "no-store" },
      );

      const firstResult: PaymentHistoryResponse = await firstResponse.json();

      if (!firstResponse.ok || !firstResult.success) {
        throw new Error(
          firstResult.message || "Không thể tải lịch sử thanh toán.",
        );
      }

      const firstPagePayments = firstResult.data.payments ?? [];
      const totalPages = Math.max(
        1,
        firstResult.data.pagination?.total_pages ?? 1,
      );

      let collectedPayments = [...firstPagePayments];

      // Lấy tiếp các trang còn lại. Chỉ chạy khi tải dữ liệu ban đầu/làm mới.
      if (totalPages > 1) {
        const remainingRequests = Array.from(
          { length: totalPages - 1 },
          (_, index) => index + 2,
        ).map(async (pageNumber) => {
          const params = new URLSearchParams({
            page: String(pageNumber),
            limit: "100",
          });

          const response = await fetch(
            `/api/tenant/payment-history?${params.toString()}`,
            { method: "GET", cache: "no-store" },
          );

          const result: PaymentHistoryResponse = await response.json();

          if (!response.ok || !result.success) {
            throw new Error(
              result.message ||
                `Không thể tải trang giao dịch ${pageNumber}.`,
            );
          }

          return result.data.payments ?? [];
        });

        const remainingPages = await Promise.all(remainingRequests);
        collectedPayments = [
          ...collectedPayments,
          ...remainingPages.flat(),
        ];
      }

      // Sắp xếp giao dịch mới nhất lên đầu.
      collectedPayments.sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime(),
      );

      setAllPayments(collectedPayments);
      setPage(1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi tải dữ liệu.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPaymentHistory();
  }, [fetchPaymentHistory]);

  const periods = useMemo(() => {
    const uniquePeriods = Array.from(
      new Set(allPayments.map(getPeriodKey).filter(Boolean)),
    );

    return uniquePeriods.sort((a, b) => b.localeCompare(a));
  }, [allPayments]);

  const filteredPayments = useMemo(() => {
    const normalizedKeyword = keyword.trim().toLowerCase();

    return allPayments.filter((payment) => {
      const matchesPeriod = !period || getPeriodKey(payment) === period;
      const matchesStatus = !status || payment.status === status;
      const matchesMethod =
        !paymentMethod || payment.payment_method === paymentMethod;

      const invoiceNumber = payment.invoice?.invoice_number ?? "";
      const transactionRef = payment.transaction_ref ?? "";
      const paymentId = payment.id;

      const matchesKeyword =
        !normalizedKeyword ||
        invoiceNumber.toLowerCase().includes(normalizedKeyword) ||
        transactionRef.toLowerCase().includes(normalizedKeyword) ||
        paymentId.toLowerCase().includes(normalizedKeyword);

      return (
        matchesPeriod &&
        matchesStatus &&
        matchesMethod &&
        matchesKeyword
      );
    });
  }, [allPayments, keyword, period, status, paymentMethod]);

  const summary = useMemo(() => {
    const totalPaid = filteredPayments
      .filter((payment) => payment.status === "SUCCESS")
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

    const totalPending = filteredPayments
      .filter((payment) => payment.status === "PENDING")
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

    return {
      totalPaid,
      totalPending,
      totalTransactions: filteredPayments.length,
      successfulCount: filteredPayments.filter(
        (payment) => payment.status === "SUCCESS",
      ).length,
    };
  }, [filteredPayments]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPayments.length / PAGE_SIZE),
  );

  const currentPayments = useMemo(() => {
    const startIndex = (page - 1) * PAGE_SIZE;
    return filteredPayments.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredPayments, page]);

  const hasActiveFilters =
    Boolean(keyword || period || status || paymentMethod);

  const clearFilters = () => {
    setKeyword("");
    setPeriod("");
    setStatus("");
    setPaymentMethod("");
    setPage(1);
  };

  const updateFilter = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="mt-5">
          <div className="mb-3 flex items-center gap-2 text-sm text-slate-500">
            <House size={16} />
            <Link
              href="/tenant/dashboard"
              className="transition hover:text-blue-600 hover:underline"
            >
              Xóm Cũ
            </Link>
            <ChevronRight size={14} />
            <span className="font-medium text-blue-600">
              Lịch sử thanh toán
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Lịch sử thanh toán
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi các khoản thanh toán, trạng thái xử lý và thông tin hóa
            đơn của bạn.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchPaymentHistory}
          disabled={loading}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border bg-background px-4 text-sm font-medium transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Làm mới dữ liệu
        </button>
      </div>

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Đã thanh toán"
          value={formatMoney(summary.totalPaid)}
          description={`${summary.successfulCount} giao dịch thành công`}
          icon={<Wallet size={20} />}
          iconClass="bg-emerald-50 text-emerald-600"
        />
        <SummaryCard
          title="Chờ xác nhận"
          value={formatMoney(summary.totalPending)}
          description="Tổng các khoản đang chờ xử lý"
          icon={<Clock3 size={20} />}
          iconClass="bg-amber-50 text-amber-600"
        />
        <SummaryCard
          title="Tổng giao dịch"
          value={String(summary.totalTransactions)}
          description="Theo điều kiện lọc hiện tại"
          icon={<CreditCard size={20} />}
          iconClass="bg-blue-50 text-blue-600"
        />
        <SummaryCard
          title="Đang hiển thị"
          value={`${currentPayments.length}/${filteredPayments.length}`}
          description={`Trang ${page}/${totalPages}`}
          icon={<FileText size={20} />}
          iconClass="bg-violet-50 text-violet-600"
        />
      </div>

      {/* Filters */}
      <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Bộ lọc giao dịch</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Kết quả được lọc trực tiếp trên dữ liệu đã tải, không cần gọi lại
              API.
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 self-start text-sm font-medium text-blue-600 hover:underline sm:self-auto"
            >
              <X size={15} />
              Xóa bộ lọc
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <label
              htmlFor="payment-keyword"
              className="mb-1.5 block text-sm font-medium"
            >
              Tìm kiếm
            </label>
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                id="payment-keyword"
                value={keyword}
                onChange={(event) =>
                  updateFilter(setKeyword, event.target.value)
                }
                placeholder="Mã giao dịch, hóa đơn..."
                className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="payment-period"
              className="mb-1.5 block text-sm font-medium"
            >
              Kỳ thanh toán
            </label>
            <div className="relative">
              <CalendarDays
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <select
                id="payment-period"
                value={period}
                onChange={(event) =>
                  updateFilter(setPeriod, event.target.value)
                }
                className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
              >
                <option value="">Tất cả kỳ</option>
                {periods.map((item) => (
                  <option key={item} value={item}>
                    {formatPeriod(item)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="payment-status"
              className="mb-1.5 block text-sm font-medium"
            >
              Trạng thái
            </label>
            <select
              id="payment-status"
              value={status}
              onChange={(event) =>
                updateFilter(setStatus, event.target.value)
              }
              className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING">Chờ xác nhận</option>
              <option value="SUCCESS">Thành công</option>
              <option value="FAILED">Thất bại</option>
              <option value="CANCELLED">Đã hủy</option>
              <option value="REFUNDED">Đã hoàn tiền</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="payment-method"
              className="mb-1.5 block text-sm font-medium"
            >
              Phương thức
            </label>
            <select
              id="payment-method"
              value={paymentMethod}
              onChange={(event) =>
                updateFilter(setPaymentMethod, event.target.value)
              }
              className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
            >
              <option value="">Tất cả phương thức</option>
              <option value="CASH">Tiền mặt</option>
              <option value="BANK_TRANSFER">Chuyển khoản</option>
              <option value="PAYOS">PayOS</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
          <span>
            Tìm thấy{" "}
            <strong className="text-foreground">
              {filteredPayments.length}
            </strong>{" "}
            giao dịch phù hợp
          </span>
          <span>
            Tổng dữ liệu: {allPayments.length} giao dịch
          </span>
        </div>
      </section>

      {/* Payment list */}
      <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="flex flex-col gap-1 border-b px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="font-semibold">Danh sách giao dịch</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Sắp xếp theo thời điểm ghi nhận mới nhất.
            </p>
          </div>
          {!loading && !error && (
            <span className="text-xs text-muted-foreground">
              {filteredPayments.length > 0
                ? `${(page - 1) * PAGE_SIZE + 1}–${Math.min(
                    page * PAGE_SIZE,
                    filteredPayments.length,
                  )} trên ${filteredPayments.length}`
                : "Không có kết quả"}
            </span>
          )}
        </div>

        {error ? (
          <div className="p-10 text-center">
            <p className="font-medium text-red-600">
              Không thể tải lịch sử thanh toán
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <button
              type="button"
              onClick={fetchPaymentHistory}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <RefreshCw size={15} />
              Thử tải lại
            </button>
          </div>
        ) : loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="h-16 animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
            <div className="mb-3 rounded-full bg-muted p-4">
              <Wallet size={28} className="text-muted-foreground" />
            </div>
            <p className="font-semibold">
              {hasActiveFilters
                ? "Không tìm thấy giao dịch phù hợp"
                : "Chưa có giao dịch thanh toán"}
            </p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {hasActiveFilters
                ? "Thử thay đổi điều kiện lọc hoặc xóa bộ lọc để xem toàn bộ giao dịch."
                : "Các giao dịch thanh toán hóa đơn của bạn sẽ được hiển thị tại đây."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 text-sm font-medium text-blue-600 hover:underline"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Giao dịch</th>
                    <th className="px-4 py-3 font-semibold">Hóa đơn</th>
                    <th className="px-4 py-3 font-semibold">Kỳ</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Số tiền
                    </th>
                    <th className="px-4 py-3 font-semibold">Phương thức</th>
                    <th className="px-4 py-3 font-semibold">Thời gian</th>
                    <th className="px-4 py-3 font-semibold">Trạng thái</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {currentPayments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="transition hover:bg-muted/30"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold">
                          {payment.transaction_ref || `TM-${payment.id}`}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          ID: {payment.id}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <Link
                          href="/tenant/invoices"
                          className="font-medium text-primary hover:underline"
                        >
                          {payment.invoice?.invoice_number || "—"}
                        </Link>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {payment.invoice
                            ? formatPeriod(getPeriodKey(payment))
                            : "Không xác định kỳ"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        {payment.invoice
                          ? `${String(
                              payment.invoice.billing_month,
                            ).padStart(2, "0")}/${payment.invoice.billing_year}`
                          : "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right font-semibold">
                        {formatMoney(payment.amount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        {paymentMethodLabels[payment.payment_method] ??
                          payment.payment_method}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <p>{formatDateTime(payment.created_at)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Ngày thanh toán: {formatDateOnly(payment.payment_date)}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={payment.status} />
                        {payment.rejection_reason && (
                          <p
                            className="mt-1 max-w-[180px] truncate text-xs text-red-600"
                            title={payment.rejection_reason}
                          >
                            {payment.rejection_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedPayment(payment)}
                          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition hover:bg-muted"
                        >
                          <FileText size={14} />
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y md:hidden">
              {currentPayments.map((payment) => (
                <article key={payment.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {payment.invoice?.invoice_number || "Giao dịch"}
                      </p>
                      <p className="mt-1 break-all text-xs text-muted-foreground">
                        {payment.transaction_ref || `TM-${payment.id}`}
                      </p>
                    </div>
                    <StatusBadge status={payment.status} />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">
                      Số tiền
                    </span>
                    <span className="text-base font-bold">
                      {formatMoney(payment.amount)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Kỳ hóa đơn
                      </p>
                      <p className="mt-1 font-medium">
                        {payment.invoice
                          ? formatPeriod(getPeriodKey(payment))
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Phương thức
                      </p>
                      <p className="mt-1 font-medium">
                        {paymentMethodLabels[payment.payment_method] ??
                          payment.payment_method}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Thời điểm ghi nhận
                      </p>
                      <p className="mt-1 font-medium">
                        {formatDateTime(payment.created_at)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Ngày thanh toán
                      </p>
                      <p className="mt-1 font-medium">
                        {formatDateOnly(payment.payment_date)}
                      </p>
                    </div>
                  </div>

                  {payment.proof_image_url && (
                    <a
                      href={payment.proof_image_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                    >
                      <ImageIcon size={16} />
                      Xem ảnh minh chứng
                    </a>
                  )}

                  {payment.rejection_reason && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      <p className="font-semibold">Lý do từ chối</p>
                      <p className="mt-1">{payment.rejection_reason}</p>
                    </div>
                  )}

                  {payment.note && (
                    <div className="rounded-lg bg-muted/50 p-3 text-sm">
                      <p className="text-xs font-medium text-muted-foreground">
                        Ghi chú
                      </p>
                      <p className="mt-1 whitespace-pre-wrap">
                        {payment.note}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedPayment(payment)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold transition hover:bg-muted"
                  >
                    <FileText size={16} />
                    Xem chi tiết giao dịch
                  </button>
                </article>
              ))}
            </div>
          </>
        )}

        {/* Payment detail dialog */}
        {selectedPayment && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setSelectedPayment(null);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="payment-detail-title"
              className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-background shadow-2xl"
            >
              <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b bg-background px-5 py-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Thông tin giao dịch
                  </p>
                  <h2
                    id="payment-detail-title"
                    className="mt-1 text-lg font-bold"
                  >
                    {selectedPayment.transaction_ref ||
                      `Giao dịch #${selectedPayment.id}`}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Hóa đơn {selectedPayment.invoice?.invoice_number ?? "—"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPayment(null)}
                  aria-label="Đóng chi tiết giao dịch"
                  className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-5 p-5">
                <div className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Số tiền giao dịch</p>
                    <p className="mt-1 text-2xl font-bold">
                      {formatMoney(selectedPayment.amount)}
                    </p>
                  </div>
                  <StatusBadge status={selectedPayment.status} />
                </div>

                <DetailSection title="Thông tin thanh toán">
                  <DetailItem
                    label="Mã giao dịch"
                    value={selectedPayment.transaction_ref || `TM-${selectedPayment.id}`}
                  />
                  <DetailItem
                    label="Mã thanh toán nội bộ"
                    value={selectedPayment.id}
                  />
                  <DetailItem
                    label="Hóa đơn"
                    value={selectedPayment.invoice?.invoice_number ?? "—"}
                  />
                  <DetailItem
                    label="Kỳ hóa đơn"
                    value={
                      selectedPayment.invoice
                        ? formatPeriod(getPeriodKey(selectedPayment))
                        : "—"
                    }
                  />
                  <DetailItem
                    label="Phương thức"
                    value={
                      paymentMethodLabels[selectedPayment.payment_method] ??
                      selectedPayment.payment_method
                    }
                  />
                  <DetailItem
                    label="Ngày thanh toán khai báo"
                    value={formatDateOnly(selectedPayment.payment_date)}
                  />
                  {selectedPayment.payos_order_code && (
                    <DetailItem
                      label="Mã đơn hàng PayOS"
                      value={selectedPayment.payos_order_code}
                    />
                  )}
                </DetailSection>

              <DetailSection title="Thời gian và xử lý">
                  <DetailItem
                    label="Thời điểm tạo giao dịch"
                    value={formatDateTime(selectedPayment.created_at)}
                  />

                  <DetailItem
                    label="Thời điểm cập nhật"
                    value={formatDateTime(selectedPayment.updated_at ?? null)}
                  />

                  <DetailItem
                    label="Thời điểm xử lý"
                    value={formatDateTime(selectedPayment.processed_at ?? null)}
                  />

                  {/* Chỉ hiển thị người ghi nhận đối với thanh toán tiền mặt */}
                  {selectedPayment.payment_method === "CASH" && (
                    <DetailItem
                      label="Người ghi nhận"
                      value={
                        selectedPayment.created_by?.full_name ||
                        selectedPayment.created_by?.email ||
                        "Chưa có thông tin"
                      }
                      subValue={selectedPayment.created_by?.email ?? undefined}
                    />
                  )}

                  {/* Chỉ hiển thị quản trị viên xử lý đối với chuyển khoản và PayOS */}
                  {["BANK_TRANSFER", "PAYOS"].includes(
                    selectedPayment.payment_method
                  ) && (
                    <DetailItem
                      label="Quản trị viên xử lý"
                      value={
                        selectedPayment.processed_by?.full_name ||
                        selectedPayment.processed_by?.email ||
                        (selectedPayment.status === "PENDING"
                          ? "Đang chờ quản trị viên xử lý"
                          : "Chưa có dữ liệu người xử lý")
                      }
                      subValue={selectedPayment.processed_by?.email ?? undefined}
                    />
                  )}
                </DetailSection>

                {selectedPayment.proof_image_url && (
                  <DetailSection title="Ảnh minh chứng">
                    <a
                      href={selectedPayment.proof_image_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                    >
                      <ImageIcon size={17} />
                      Mở ảnh minh chứng trong tab mới
                    </a>
                    <a
                      href={selectedPayment.proof_image_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 block max-w-sm overflow-hidden rounded-lg border"
                    >
                      <img
                        src={selectedPayment.proof_image_url}
                        alt="Ảnh minh chứng thanh toán"
                        className="max-h-64 w-full object-contain"
                      />
                    </a>
                  </DetailSection>
                )}

                {selectedPayment.rejection_reason && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                    <p className="font-semibold">Lý do từ chối</p>
                    <p className="mt-1 whitespace-pre-wrap">
                      {selectedPayment.rejection_reason}
                    </p>
                  </div>
                )}

                {selectedPayment.note && (
                  <DetailSection title="Ghi chú">
                    <p className="whitespace-pre-wrap text-sm">
                      {selectedPayment.note}
                    </p>
                  </DetailSection>
                )}
              </div>

              <div className="sticky bottom-0 flex justify-end border-t bg-background px-5 py-4">
                <button
                  type="button"
                  onClick={() => setSelectedPayment(null)}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
                >
                  Đóng
                </button>
              </div>
            </section>
          </div>
        )}

        {/* Frontend pagination */}
        {!loading && !error && filteredPayments.length > 0 && (
          <div className="flex flex-col gap-3 border-t px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Hiển thị {(page - 1) * PAGE_SIZE + 1}–
              {Math.min(page * PAGE_SIZE, filteredPayments.length)} trong{" "}
              {filteredPayments.length} giao dịch
            </p>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={16} />
                Trước
              </button>

              <span className="min-w-20 text-center text-sm text-muted-foreground">
                {page} / {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                Sau
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function DetailSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <h3 className="border-b pb-2 text-sm font-semibold">{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function DetailItem({
  label,
  value,
  subValue,
}: {
  label: string;
  value: string;
  subValue?: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-sm font-medium">{value}</p>
      {subValue && (
        <p className="mt-0.5 break-all text-xs text-muted-foreground">
          {subValue}
        </p>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  value,
  description,
  icon,
  iconClass,
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-2 text-xl font-bold tracking-tight">{value}</p>
        </div>
        <div className={`rounded-lg p-2.5 ${iconClass}`}>{icon}</div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        statusStyles[status] ?? "bg-gray-100 text-gray-600"
      }`}
    >
      {paymentStatusLabels[status] ?? status}
    </span>
  );
}
