"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  CheckCircle2,
  DollarSign,
  Package,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import { StockMovementType } from "@/types/inventory";

function getUtcDayMs(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function parseIsoDateUtcMs(dateStr?: string): number | null {
  if (!dateStr) {
    return null;
  }
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return null;
  }
  const [year, month, day] = parts;
  return Date.UTC(year, month - 1, day);
}

function formatMovementTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function MovementBadge({ type }: { type: StockMovementType }) {
  if (type === "IN") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        <ArrowUpRight className="h-3 w-3" />
        IN
      </span>
    );
  }
  if (type === "OUT") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
        <ArrowDownRight className="h-3 w-3" />
        OUT
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
      <SlidersHorizontal className="h-3 w-3" />
      ADJUST
    </span>
  );
}

export default function OverviewPage() {
  const {
    activeStore,
    activeStoreConfig,
    products,
    movements,
    settings,
    isHydrated,
    adjustStock,
    formatCurrency,
  } = useInventory();

  const metrics = useMemo(() => {
    const totalSkus = products.length;
    const totalUnits = products.reduce((sum, item) => sum + item.quantity, 0);
    const lowStockItems = products
      .filter((item) => item.quantity <= item.minStock)
      .sort((a, b) => {
        if (a.quantity === 0 && b.quantity !== 0) return -1;
        if (a.quantity !== 0 && b.quantity === 0) return 1;
        return a.quantity - b.quantity;
      });
    const outOfStockCount = lowStockItems.filter(
      (item) => item.quantity === 0
    ).length;
    const retailValue = products.reduce(
      (sum, item) => sum + item.quantity * item.sellingPrice,
      0
    );
    const costValue = products.reduce(
      (sum, item) => sum + item.quantity * item.costPrice,
      0
    );

    return {
      totalSkus,
      totalUnits,
      lowStockItems,
      lowOrOutCount: lowStockItems.length,
      outOfStockCount,
      retailValue,
      costValue,
    };
  }, [products]);

  const expiryStats = useMemo(() => {
    if (!activeStoreConfig?.enableExpiryAlerts) {
      return { expiredCount: 0, expiringSoonCount: 0 };
    }

    const todayMs = getUtcDayMs(new Date());
    const msPerDay = 86_400_000;
    let expiredCount = 0;
    let expiringSoonCount = 0;

    for (const product of products) {
      const expMs = parseIsoDateUtcMs(product.meta?.expiryDate);
      if (expMs === null) continue;
      const daysUntilExpiry = Math.round((expMs - todayMs) / msPerDay);
      if (daysUntilExpiry < 0) {
        expiredCount += 1;
      } else if (daysUntilExpiry <= 30) {
        expiringSoonCount += 1;
      }
    }

    return { expiredCount, expiringSoonCount };
  }, [activeStoreConfig, products]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { units: number; skuCount: number }>();

    for (const category of activeStoreConfig?.categories ?? []) {
      map.set(category, { units: 0, skuCount: 0 });
    }

    for (const product of products) {
      const current = map.get(product.category) ?? { units: 0, skuCount: 0 };
      map.set(product.category, {
        units: current.units + product.quantity,
        skuCount: current.skuCount + 1,
      });
    }

    return Array.from(map.entries())
      .map(([category, data]) => {
        const percentage =
          metrics.totalUnits > 0
            ? Math.round((data.units / metrics.totalUnits) * 100)
            : 0;
        const barWidth =
          metrics.totalUnits > 0 ? (data.units / metrics.totalUnits) * 100 : 0;
        return {
          category,
          units: data.units,
          skuCount: data.skuCount,
          percentage,
          barWidth,
        };
      })
      .sort((a, b) => b.units - a.units);
  }, [activeStoreConfig, products, metrics.totalUnits]);

  const recentMovements = useMemo(() => movements.slice(0, 5), [movements]);

  if (!isHydrated) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-56 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-28 rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-72 rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]" />
          <div className="h-72 rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]" />
        </div>
      </div>
    );
  }

  const showExpiryBanner =
    Boolean(activeStoreConfig?.enableExpiryAlerts) &&
    (expiryStats.expiredCount > 0 || expiryStats.expiringSoonCount > 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Staff Overview
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live inventory snapshot for{" "}
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {activeStore?.name ?? "Active Store"}
            </span>
          </p>
        </div>
        <Link
          href="/products"
          className="inline-flex w-fit items-center gap-1.5 rounded-xl bg-[#4F46E5] px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
        >
          Manage Inventory
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Top KPI Row */}
      <section
        aria-label="Key inventory metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total SKUs
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {metrics.totalSkus}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Active catalog items
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Units in Stock
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <Boxes className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {metrics.totalUnits.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {categoryBreakdown.filter((c) => c.skuCount > 0).length}{" "}
            categories
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Low &amp; Out-of-Stock
            </span>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                metrics.lowOrOutCount > 0
                  ? "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
                  : "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {metrics.lowOrOutCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.outOfStockCount} out of stock &bull;{" "}
            {metrics.lowOrOutCount - metrics.outOfStockCount} low stock
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Retail Stock Value
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <DollarSign className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {formatCurrency(metrics.retailValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {settings.hideCostFromStaff
              ? "Based on selling price"
              : `Cost Value: ${formatCurrency(metrics.costValue)}`}
          </p>
        </div>
      </section>

      {/* Conditional Expiry Alert Banner */}
      {showExpiryBanner && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/30 dark:bg-amber-500/10"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                Expiry Attention Required
              </h2>
              <p className="mt-0.5 text-sm text-amber-800 dark:text-amber-300/90">
                {expiryStats.expiredCount > 0 && (
                  <span className="font-semibold text-rose-700 dark:text-rose-300">
                    {expiryStats.expiredCount} expired
                  </span>
                )}
                {expiryStats.expiredCount > 0 &&
                  expiryStats.expiringSoonCount > 0 && <span> and </span>}
                {expiryStats.expiringSoonCount > 0 && (
                  <span className="font-semibold">
                    {expiryStats.expiringSoonCount} expiring within 30 days
                  </span>
                )}
                <span> in {activeStore?.name}.</span>
              </p>
            </div>
          </div>

          <Link
            href="/products"
            className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
          >
            Inspect Expiry Items
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Two-Column Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Category Stock Breakdown */}
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Category Stock Breakdown
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Units and share of total on-hand inventory
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {metrics.totalUnits} units
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No categories configured for this store.
            </p>
          ) : (
            <div className="space-y-4">
              {categoryBreakdown.map((item) => (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {item.category}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {item.units}
                      </span>{" "}
                      units ({item.percentage}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#4F46E5] transition-all duration-300"
                      style={{ width: `${item.barWidth}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right: Needs Restock Now */}
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Needs Restock Now
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Items at or below minimum stock threshold
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                metrics.lowOrOutCount > 0
                  ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              }`}
            >
              {metrics.lowOrOutCount} alerts
            </span>
          </div>

          {metrics.lowStockItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center dark:border-slate-700">
              <CheckCircle2 className="h-8 w-8 text-emerald-500" />
              <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                All stock levels look healthy
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Every product is above its minimum stock threshold.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {metrics.lowStockItems.map((product) => {
                const isOut = product.quantity === 0;
                return (
                  <div
                    key={product.id}
                    className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {product.name}
                        </p>
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isOut
                              ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                          }`}
                        >
                          {isOut ? "Out of Stock" : "Low Stock"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {product.sku} &bull; Qty:{" "}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {product.quantity}
                        </span>{" "}
                        / Min: {product.minStock}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        adjustStock(
                          product.id,
                          10,
                          "IN",
                          "Quick +10 restock from Overview"
                        )
                      }
                      className="inline-flex w-fit shrink-0 items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] transition-colors hover:bg-[#4F46E5] hover:text-white dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-[#4F46E5] dark:hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      +10 Restock
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recent Activity Strip */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Activity
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest 5 stock movements in {activeStore?.name ?? "this store"}
            </p>
          </div>
          <Link
            href="/movements"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:underline dark:text-indigo-400"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentMovements.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No stock movements recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentMovements.map((movement) => (
              <div
                key={movement.id}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <MovementBadge type={movement.type} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {movement.productName}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {movement.reason}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      movement.quantityChange > 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {movement.quantityChange > 0
                      ? `+${movement.quantityChange}`
                      : movement.quantityChange}
                  </span>
                  <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    {formatMovementTime(movement.timestamp)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
