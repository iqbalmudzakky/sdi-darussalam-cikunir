"use client";

import { useEffect, useRef, useState } from "react";
import { cva } from "class-variance-authority";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Inbox,
  Loader2,
  MessageCircle,
  Receipt,
  Search,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/form/button";
import { Input } from "@/components/ui/form/input";
import { Calendar } from "@/components/ui/form/calendar";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/overlay/popover";
import { buildWhatsAppLink } from "@/lib/social/whatsapp";
import { getRevenueSummary, listPayments } from "@/lib/api/payment/payments";
import { useToast } from "@/hooks/shared/useToast";
import {
  formatDate,
  formatDateTime,
  parseDateOnly,
  toDateOnly,
} from "@/lib/date";
import { formatAmount, formatMethod, isOrphaned } from "@/lib/payment";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminEmptyState } from "@/components/admin/shared/AdminEmptyState";
import {
  PAYMENT_STATUS_META,
  PaymentStatusBadge,
} from "@/components/admin/shared/PaymentStatusBadge";
import { TransactionDetailDialog } from "@/components/admin/transactions/TransactionDetailDialog";
import type {
  ListPaymentsParams,
  Payment,
  PaymentRevenueSummary,
  PaymentSortDirection,
  PaymentStatus,
} from "@/types/payment/Payment";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 600;

const FILTER_STATUSES: PaymentStatus[] = ["success", "pending"];

const chipVariants = cva(
  "flex shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
);

export default function AdminTransactionsPage() {
  const toast = useToast();

  const [items, setItems] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PaymentStatus[]>([]);
  const [sort, setSort] = useState<PaymentSortDirection>("desc");
  const [detailItem, setDetailItem] = useState<Payment | null>(null);

  const [paidFrom, setPaidFrom] = useState("");
  const [paidTo, setPaidTo] = useState("");
  const [revenueSummary, setRevenueSummary] =
    useState<PaymentRevenueSummary | null>(null);
  const [isSummaryLoading, setIsSummaryLoading] = useState(true);

  const isLoadingMoreRef = useRef(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  async function loadPayments(isCancelled: () => boolean) {
    setIsRefreshing(true);
    setLoadError(false);

    const params: ListPaymentsParams = {
      search,
      statuses: statusFilter,
      sort,
      limit: PAGE_SIZE,
      offset: 0,
      paidFrom,
      paidTo,
    };

    try {
      const page = await listPayments(params);
      if (isCancelled()) return;
      setItems(page.items);
      setTotal(page.total);
      setHasMore(page.has_more);
    } catch (error) {
      if (isCancelled()) return;
      console.error("Failed to load payments:", error);
      setLoadError(true);
    } finally {
      if (isCancelled()) return;
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }

  // Lepas dari pencarian/chip status — total ini selalu status Lunas saja.
  async function loadRevenueSummary(isCancelled: () => boolean) {
    setIsSummaryLoading(true);

    try {
      const summary = await getRevenueSummary({ paidFrom, paidTo });
      if (isCancelled()) return;
      setRevenueSummary(summary);
    } catch (error) {
      if (isCancelled()) return;
      console.error("Failed to load revenue summary:", error);
      setRevenueSummary(null);
    } finally {
      if (isCancelled()) return;
      setIsSummaryLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(
      () => setSearch(searchInput.trim()),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;

    loadPayments(() => cancelled);

    return () => {
      cancelled = true;
    };
  }, [search, statusFilter, sort, paidFrom, paidTo]);

  useEffect(() => {
    let cancelled = false;

    loadRevenueSummary(() => cancelled);

    return () => {
      cancelled = true;
    };
  }, [paidFrom, paidTo]);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) handleLoadMore();
    });

    observer.observe(sentinel);

    return () => observer.disconnect();
  }, [hasMore, items.length, search, statusFilter, sort, paidFrom, paidTo]);

  async function handleLoadMore() {
    if (isLoadingMoreRef.current) return;
    isLoadingMoreRef.current = true;

    const params: ListPaymentsParams = {
      search,
      statuses: statusFilter,
      sort,
      limit: PAGE_SIZE,
      offset: items.length,
      paidFrom,
      paidTo,
    };

    try {
      const page = await listPayments(params);
      setItems((prev) => [...prev, ...page.items]);
      setTotal(page.total);
      setHasMore(page.has_more);
    } catch (error) {
      console.error("Failed to load more payments:", error);
      setHasMore(false);
      toast.error("Gagal memuat data berikutnya", "Coba refresh halaman.");
    } finally {
      isLoadingMoreRef.current = false;
    }
  }

  function toggleStatusFilter(status: PaymentStatus) {
    setStatusFilter((prev) =>
      prev.includes(status)
        ? prev.filter((value) => value !== status)
        : [...prev, status],
    );
  }

  const hasActiveFilter =
    search !== "" ||
    statusFilter.length > 0 ||
    paidFrom !== "" ||
    paidTo !== "";
  const hasDateRange = paidFrom !== "" || paidTo !== "";
  const paidFromDate = parseDateOnly(paidFrom);
  const paidToDate = parseDateOnly(paidTo);

  return (
    <div className="mx-auto max-w-6xl">
      <AdminPageHeader
        title="Transaksi"
        description="Semua pembayaran pendaftaran, online maupun tunai."
        count={isLoading || loadError ? undefined : total}
      />

      <div className="mb-5 rounded-xl border border-gray-200 bg-white shadow-(--admin-card-shadow) p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-gray-500">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-brand-700">
                <Wallet className="h-4 w-4" />
              </span>
              <span className="text-sm font-medium text-gray-600">
                Total Pemasukan
              </span>
            </div>

            <div className="mt-2 flex items-baseline gap-3">
              {isSummaryLoading ? (
                <Loader2 className="h-6 w-6 animate-spin text-gray-300" />
              ) : (
                <>
                  <p className="text-3xl font-semibold tracking-tight text-gray-900 tabular-nums">
                    {formatAmount(revenueSummary?.totalAmount ?? 0)}
                  </p>
                </>
              )}
            </div>

            <p className="mt-1 text-xs text-gray-500">
              Gross, belum dikurangi biaya admin DOKU (MDR).
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <AdminDateField
              id="paid-from"
              label="Dari"
              value={paidFrom}
              onChange={setPaidFrom}
              disabled={paidToDate ? { after: paidToDate } : undefined}
            />

            <AdminDateField
              id="paid-to"
              label="Sampai"
              value={paidTo}
              onChange={setPaidTo}
              disabled={paidFromDate ? { before: paidFromDate } : undefined}
            />

            {hasDateRange && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPaidFrom("");
                  setPaidTo("");
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="mb-5 flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Cari nomor invoice, nama siswa, atau NIK..."
              aria-label="Cari transaksi"
              className="pr-9 pl-9"
            />

            {isRefreshing && !isLoading && (
              <Loader2 className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 animate-spin text-gray-400" />
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setSort((prev) => (prev === "desc" ? "asc" : "desc"))
            }
            className="shrink-0"
            title={
              sort === "desc"
                ? "Urut dari transaksi terbaru"
                : "Urut dari transaksi terlama"
            }
          >
            {sort === "desc" ? (
              <ArrowDown className="h-4 w-4" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
            {sort === "desc" ? "Terbaru" : "Terlama"}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_STATUSES.map((status) => {
            const meta = PAYMENT_STATUS_META[status];
            const isActive = statusFilter.includes(status);
            return (
              <button
                key={status}
                type="button"
                onClick={() => toggleStatusFilter(status)}
                aria-pressed={isActive}
                className={cn(
                  chipVariants(),
                  isActive
                    ? cn(meta.className, "border-current/30")
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-100",
                )}
              >
                <meta.icon className="h-3.5 w-3.5" />
                {meta.label}
              </button>
            );
          })}

          {statusFilter.length > 0 && (
            <button
              type="button"
              onClick={() => setStatusFilter([])}
              className="px-2 py-1.5 text-xs font-medium text-gray-500 underline-offset-2 transition-colors hover:text-gray-900 hover:underline"
            >
              Reset filter
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4">
          <p className="text-sm font-medium text-red-700">
            Gagal memuat data transaksi. Coba refresh halaman.
          </p>
        </div>
      ) : items.length === 0 ? (
        <AdminEmptyState
          icon={hasActiveFilter ? Search : Inbox}
          title={
            hasActiveFilter ? "Tidak ada yang cocok" : "Belum ada transaksi"
          }
          description={
            hasActiveFilter
              ? "Coba ubah kata kunci pencarian atau filter statusnya."
              : "Data akan muncul di sini begitu ada orang tua yang memulai pembayaran pendaftaran."
          }
        />
      ) : (
        <div
          className={cn(
            "transition-opacity",
            isRefreshing && "pointer-events-none opacity-50",
          )}
        >
          {/*
            Satu tabel berbingkai dengan kepala kolom. Lebar tiap
            kolom di kepala harus sama dengan lebar di TransactionRow.
          */}
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-(--admin-card-shadow)">
            <div className="flex min-w-260 flex-col">
              <div className="flex items-center gap-3 border-b border-gray-200 bg-gray-50 px-4 py-2.5 text-[11px] font-semibold tracking-[0.06em] text-gray-500 uppercase">
                <span className="min-w-50 flex-1">Siswa</span>
                <span className="w-52 shrink-0">Invoice</span>
                <span className="w-28 shrink-0">Nominal</span>
                <span className="w-44 shrink-0">Status</span>
                <span className="w-40 shrink-0">Waktu</span>
                <span className="w-18 shrink-0 text-right">Aksi</span>
              </div>

              {items.map((item) => (
                <TransactionRow
                  key={item.id}
                  item={item}
                  onOpenDetail={() => setDetailItem(item)}
                />
              ))}
            </div>
          </div>

          {hasMore ? (
            <div ref={loadMoreRef} className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-gray-400">
              Semua {total} transaksi sudah ditampilkan.
            </p>
          )}
        </div>
      )}

      <TransactionDetailDialog
        item={detailItem}
        onOpenChange={(open) => !open && setDetailItem(null)}
      />
    </div>
  );
}

function TransactionRow({
  item,
  onOpenDetail,
}: {
  item: Payment;
  onOpenDetail: () => void;
}) {
  const orphaned = isOrphaned(item);

  return (
    <div
      className={cn(
        "flex items-center gap-3 border-b border-gray-200 px-4 py-3 transition-colors last:border-b-0",
        orphaned ? "bg-red-50/60 hover:bg-red-50" : "hover:bg-gray-50",
      )}
    >
      <div className="min-w-50 flex-1">
        <p className="truncate font-semibold text-gray-900">
          {item.full_name ?? "Nama tidak tercatat"}
        </p>
        <p className="truncate text-xs text-gray-500">
          NIK {item.student_nik ?? "-"}
        </p>
      </div>

      <div className="w-52 shrink-0">
        <p className="truncate font-mono text-xs text-gray-700">
          {item.invoice_number}
        </p>
        <p className="truncate text-xs text-gray-400 capitalize">
          {formatMethod(item.payment_method)}
          {item.source === "manual" && " · Manual"}
        </p>
      </div>

      <p className="w-28 shrink-0 text-sm font-medium tabular-nums text-gray-900">
        {formatAmount(item.amount)}
      </p>

      <div className="flex w-44 shrink-0 flex-col items-start gap-1.5">
        <PaymentStatusBadge status={item.status} />
        {orphaned && <OrphanedBadge />}
      </div>

      <p className="w-40 shrink-0 text-xs text-gray-400">
        {formatDateTime(item.paid_at ?? item.created_at)}
      </p>

      <a
        href={buildWhatsAppLink(item.father_phone ?? item.mother_phone)}
        target="_blank"
        rel="noopener noreferrer"
        title="Hubungi orang tua"
        aria-label={`Hubungi orang tua ${item.full_name ?? ""}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-brand-700 transition-colors hover:bg-brand-100"
      >
        <MessageCircle className="h-3.5 w-3.5" />
      </a>

      <Button
        type="button"
        size="icon-sm"
        variant="outline"
        onClick={onOpenDetail}
        aria-label="Lihat detail transaksi"
        title="Lihat Detail"
      >
        <Receipt className="h-4 w-4" />
      </Button>
    </div>
  );
}

function AdminDateField({
  id,
  label,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: { before: Date } | { after: Date };
}) {
  const [isOpen, setIsOpen] = useState(false);
  const selected = parseDateOnly(value);

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-medium text-gray-600"
      >
        {label}
      </label>

      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger
          id={id}
          type="button"
          className="flex h-10 w-40 cursor-pointer items-center justify-between gap-2 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 transition-colors hover:border-gray-400"
        >
          <span className={cn("truncate", !selected && "text-gray-400")}>
            {selected ? formatDate(selected) : "Pilih tanggal"}
          </span>
          <CalendarDays className="h-4 w-4 shrink-0 text-gray-400" />
        </PopoverTrigger>

        <PopoverContent>
          <Calendar
            mode="single"
            captionLayout="dropdown"
            selected={selected}
            disabled={disabled}
            onSelect={(date) => {
              onChange(date ? toDateOnly(date) : "");
              if (date) setIsOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

function OrphanedBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700"
      title="Data pendaftarannya sudah dihapus, tetapi pembayarannya tetap tercatat."
    >
      <AlertTriangle className="h-3 w-3" />
      Pendaftaran Dihapus
    </span>
  );
}
