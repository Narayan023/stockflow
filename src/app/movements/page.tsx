"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  History,
  PlusCircle,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import { StockMovementType } from "@/types/inventory";

type MovementFilter = "All" | StockMovementType;

const QUICK_REASONS = [
  "Supplier Delivery",
  "Walk-In Sale",
  "Damaged / Expired",
  "Stock Count Correction",
] as const;

function formatMovementDateTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function MovementTypeBadge({ type }: { type: StockMovementType }) {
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

export default function MovementsPage() {
  const { activeStore, products, movements, isHydrated, adjustStock } =
    useInventory();

  const [selectedProductId, setSelectedProductId] = useState("");
  const [movementType, setMovementType] = useState<StockMovementType>("IN");
  const [adjustDirection, setAdjustDirection] = useState<"add" | "deduct">(
    "deduct"
  );
  const [quantityInput, setQuantityInput] = useState("1");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<MovementFilter>("All");
  const [searchQuery, setSearchQuery] = useState("");

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const selectedProduct = useMemo(() => {
    if (products.length === 0) return null;
    return (
      products.find((product) => product.id === selectedProductId) ??
      products[0]
    );
  }, [products, selectedProductId]);

  const filteredMovements = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return movements.filter((movement) => {
      if (typeFilter !== "All" && movement.type !== typeFilter) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        movement.productName.toLowerCase().includes(query) ||
        movement.reason.toLowerCase().includes(query)
      );
    });
  }, [movements, typeFilter, searchQuery]);

  const showToast = (message: string) => {
    setSuccessMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setSuccessMessage(null);
    }, 4500);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!selectedProduct) {
      setFormError("Please select a product first.");
      return;
    }

    const parsedQty = Number(quantityInput);
    if (
      quantityInput.trim() === "" ||
      !Number.isInteger(parsedQty) ||
      parsedQty <= 0
    ) {
      setFormError("Quantity must be a positive whole number.");
      return;
    }

    const isDeduction =
      movementType === "OUT" ||
      (movementType === "ADJUST" && adjustDirection === "deduct");

    if (isDeduction && parsedQty > selectedProduct.quantity) {
      setFormError(
        `Cannot deduct ${parsedQty} units — only ${selectedProduct.quantity} currently in stock for "${selectedProduct.name}".`
      );
      return;
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setFormError("Please enter a reason or pick a quick-fill chip.");
      return;
    }

    const delta =
      movementType === "IN"
        ? parsedQty
        : movementType === "OUT"
          ? -parsedQty
          : adjustDirection === "add"
            ? parsedQty
            : -parsedQty;

    adjustStock(selectedProduct.id, delta, movementType, trimmedReason);

    const signedLabel = delta > 0 ? `+${delta}` : `${delta}`;
    showToast(
      `Recorded ${movementType} (${signedLabel}) for ${selectedProduct.name}.`
    );
    setQuantityInput("1");
    setReason("");
  };

  if (!isHydrated) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-52 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-64 rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]" />
        <div className="h-80 rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Stock Movements
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Record incoming stock, sales deductions, and manual count adjustments
          for{" "}
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {activeStore?.name ?? "Active Store"}
          </span>
        </p>
      </div>

      {/* Subtle Success Toast / Banner */}
      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="font-medium">{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Quick Record Movement Card */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
        <div className="mb-4 flex items-center gap-2">
          <PlusCircle className="h-5 w-5 text-[#4F46E5] dark:text-indigo-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Quick Record Movement
          </h2>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Select Product */}
            <div className="lg:col-span-5">
              <label
                htmlFor="movement-product"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Product
              </label>
              <select
                id="movement-product"
                value={selectedProduct?.id ?? ""}
                onChange={(e) => {
                  setSelectedProductId(e.target.value);
                  setFormError(null);
                }}
                disabled={products.length === 0}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-[#4F46E5] focus:bg-[#FFFFFF] disabled:opacity-60 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
              >
                {products.length === 0 ? (
                  <option value="">No products available</option>
                ) : (
                  products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} ({product.quantity} in stock)
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Movement Type Toggle Pills */}
            <div className="lg:col-span-5">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Movement Type
              </span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { type: "IN", label: "Stock In (+)" },
                    { type: "OUT", label: "Stock Out (-)" },
                    { type: "ADJUST", label: "Manual Adjustment" },
                  ] as const
                ).map((option) => {
                  const active = movementType === option.type;
                  return (
                    <button
                      key={option.type}
                      type="button"
                      onClick={() => {
                        setMovementType(option.type);
                        setFormError(null);
                      }}
                      className={`rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? option.type === "IN"
                            ? "bg-emerald-600 text-white shadow-2xs"
                            : option.type === "OUT"
                              ? "bg-rose-600 text-white shadow-2xs"
                              : "bg-[#4F46E5] text-white shadow-2xs"
                          : "border border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity Input */}
            <div className="lg:col-span-2">
              <label
                htmlFor="movement-qty"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Quantity
              </label>
              <input
                id="movement-qty"
                type="number"
                min="1"
                step="1"
                value={quantityInput}
                onChange={(e) => {
                  setQuantityInput(e.target.value);
                  setFormError(null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm font-semibold tabular-nums text-slate-900 outline-none transition-colors focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
              />
            </div>
          </div>

          {movementType === "ADJUST" && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 dark:border-slate-800 dark:bg-[#0F172A]">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Adjustment Direction:
              </span>
              <button
                type="button"
                onClick={() => {
                  setAdjustDirection("add");
                  setFormError(null);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  adjustDirection === "add"
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                + Add Units
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdjustDirection("deduct");
                  setFormError(null);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  adjustDirection === "deduct"
                    ? "bg-rose-600 text-white"
                    : "bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                - Deduct Units
              </button>
            </div>
          )}

          {/* Reason Input + Quick-fill Chips */}
          <div className="space-y-2">
            <label
              htmlFor="movement-reason"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Reason / Note
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="movement-reason"
                type="text"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setFormError(null);
                }}
                placeholder="Enter reason or select a quick chip below..."
                className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
              />
              <button
                type="submit"
                disabled={products.length === 0}
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-50"
              >
                Record Movement
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Quick fill:
              </span>
              {QUICK_REASONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setReason(chip);
                    setFormError(null);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    reason === chip
                      ? "border-[#4F46E5] bg-indigo-50 text-[#4F46E5] dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
            >
              {formError}
            </p>
          )}
        </form>
      </section>

      {/* Movement History Table */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-slate-500 dark:text-slate-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Movement History
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {filteredMovements.length} of {movements.length} recorded
                entries
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1.5">
              {(["All", "IN", "OUT", "ADJUST"] as const).map((filter) => {
                const active = typeFilter === filter;
                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setTypeFilter(filter)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-[#4F46E5] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {filter}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search product or reason..."
                aria-label="Search movement history"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition-colors focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
              />
            </div>
          </div>
        </div>

        {filteredMovements.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            No stock movements match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-[#0F172A]/60 dark:text-slate-400">
                  <th className="px-5 py-3">Date &amp; Time</th>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Qty Change</th>
                  <th className="px-5 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMovements.map((movement) => (
                  <tr
                    key={movement.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                      {formatMovementDateTime(movement.timestamp)}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                      {movement.productName}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <MovementTypeBadge type={movement.type} />
                    </td>
                    <td className="px-5 py-3.5 font-bold tabular-nums whitespace-nowrap">
                      <span
                        className={
                          movement.quantityChange > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }
                      >
                        {movement.quantityChange > 0
                          ? `+${movement.quantityChange}`
                          : movement.quantityChange}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {movement.reason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
