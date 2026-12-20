"use client";

import React, { useMemo, useState } from "react";
import {
  Minus,
  PackageSearch,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { ProductModal } from "@/components/ProductModal";
import { useInventory } from "@/context/InventoryContext";
import { CustomFieldConfig, Product } from "@/types/inventory";

type StatusFilter =
  | "All"
  | "In Stock"
  | "Low Stock"
  | "Out of Stock"
  | "Expiring Soon";

function getUtcDayMs(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function getDaysUntilExpiry(expiryDate?: string): number | null {
  if (!expiryDate) return null;
  const parts = expiryDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return null;
  }
  const [year, month, day] = parts;
  const expMs = Date.UTC(year, month - 1, day);
  return Math.round((expMs - getUtcDayMs(new Date())) / 86_400_000);
}

function formatMetaValue(
  product: Product,
  field: CustomFieldConfig
): { text: string; expiryTone?: "expired" | "soon" } {
  const raw = product.meta?.[field.key];
  if (raw === undefined || raw === null || raw === "") {
    return { text: "—" };
  }
  if (field.inputType === "boolean") {
    return { text: raw ? "Yes" : "No" };
  }
  if (field.key === "warrantyMonths") {
    return { text: `${raw} mo` };
  }
  if (field.inputType === "date" && typeof raw === "string") {
    const days = getDaysUntilExpiry(raw);
    if (days !== null && days < 0) {
      return { text: `${raw} (Expired)`, expiryTone: "expired" };
    }
    if (days !== null && days <= 30) {
      return { text: `${raw} (${days}d)`, expiryTone: "soon" };
    }
    return { text: raw };
  }
  return { text: String(raw) };
}

function StockStatusBadge({ product }: { product: Product }) {
  if (product.quantity === 0) {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
        Out of Stock
      </span>
    );
  }
  if (product.quantity <= product.minStock) {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
        Low Stock
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
      In Stock
    </span>
  );
}

export default function ProductsPage() {
  const {
    activeStore,
    activeStoreConfig,
    products,
    settings,
    isHydrated,
    adjustStock,
    deleteProduct,
    formatCurrency,
  } = useInventory();

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const enableExpiryAlerts = Boolean(activeStoreConfig?.enableExpiryAlerts);
  const showCostColumns = !settings.hideCostFromStaff;
  const allowDelete = settings.allowStaffDelete;

  const keyFields = useMemo(
    () => (activeStoreConfig?.fields ?? []).slice(0, 2),
    [activeStoreConfig]
  );

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(activeStoreConfig?.categories ?? []);
    for (const product of products) {
      if (product.category) {
        set.add(product.category);
      }
    }
    return Array.from(set);
  }, [activeStoreConfig, products]);

  const effectiveCategory =
    categoryFilter === "All" || categoryOptions.includes(categoryFilter)
      ? categoryFilter
      : "All";

  const effectiveStatus: StatusFilter =
    statusFilter === "Expiring Soon" && !enableExpiryAlerts
      ? "All"
      : statusFilter;

  const statusPills: StatusFilter[] = useMemo(() => {
    const base: StatusFilter[] = [
      "All",
      "In Stock",
      "Low Stock",
      "Out of Stock",
    ];
    if (enableExpiryAlerts) {
      base.push("Expiring Soon");
    }
    return base;
  }, [enableExpiryAlerts]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      if (
        effectiveCategory !== "All" &&
        product.category !== effectiveCategory
      ) {
        return false;
      }

      if (effectiveStatus === "In Stock") {
        if (product.quantity <= product.minStock) return false;
      } else if (effectiveStatus === "Low Stock") {
        if (product.quantity === 0 || product.quantity > product.minStock) {
          return false;
        }
      } else if (effectiveStatus === "Out of Stock") {
        if (product.quantity !== 0) return false;
      } else if (effectiveStatus === "Expiring Soon") {
        const days = getDaysUntilExpiry(product.meta?.expiryDate);
        if (days === null || days > 30) return false;
      }

      if (!query) {
        return true;
      }

      const metaStrings = Object.values(product.meta ?? {})
        .filter((val) => val !== undefined && val !== null)
        .map((val) => String(val).toLowerCase());

      const searchable = [
        product.name.toLowerCase(),
        product.sku.toLowerCase(),
        product.supplier.toLowerCase(),
        product.category.toLowerCase(),
        ...metaStrings,
      ];

      return searchable.some((field) => field.includes(query));
    });
  }, [products, effectiveCategory, effectiveStatus, searchQuery]);

  const openAddModal = () => {
    setEditingProduct(null);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setModalOpen(true);
  };

  const handleDelete = (product: Product) => {
    if (!allowDelete) return;
    if (
      window.confirm(
        `Delete "${product.name}" (${product.sku}) from ${activeStore?.name ?? "this store"}?`
      )
    ) {
      deleteProduct(product.id);
    }
  };

  const calculateMarginPercent = (product: Product): number => {
    if (product.sellingPrice <= 0) return 0;
    return Math.round(
      ((product.sellingPrice - product.costPrice) / product.sellingPrice) * 100
    );
  };

  const clearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("All");
    setStatusFilter("All");
  };

  if (!isHydrated) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-24 rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]" />
        <div className="h-80 rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Inventory Catalog
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {activeStore?.name ?? "Active Store"} &bull;{" "}
            {filteredProducts.length} of {products.length} items shown
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {/* Filter & Action Bar */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-[#FFFFFF] p-4 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, SKU, supplier, batch, salt, brand..."
              aria-label="Search products"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
            />
          </div>

          <div className="w-full md:w-60">
            <select
              value={effectiveCategory}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-800 outline-none transition-colors focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
            >
              <option value="All">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {statusPills.map((pill) => {
            const active = effectiveStatus === pill;
            return (
              <button
                key={pill}
                type="button"
                onClick={() => setStatusFilter(pill)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#4F46E5] text-white shadow-2xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {pill}
              </button>
            );
          })}
        </div>
      </section>

      {/* Product List */}
      {filteredProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-[#FFFFFF] px-6 py-14 text-center dark:border-slate-700 dark:bg-[#1E293B]">
          <PackageSearch className="h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            No matching products found
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Try adjusting your search query, category filter, or stock status
            filter.
          </p>
          {(searchQuery ||
            effectiveCategory !== "All" ||
            effectiveStatus !== "All") && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-[#0F172A]/60 dark:text-slate-400">
                    <th className="px-4 py-3.5">Product &amp; SKU</th>
                    <th className="px-4 py-3.5">Category</th>
                    {keyFields.map((field) => (
                      <th key={field.key} className="px-4 py-3.5">
                        {field.label}
                      </th>
                    ))}
                    <th className="px-4 py-3.5">Selling Price</th>
                    {showCostColumns && (
                      <th className="px-4 py-3.5">Cost &amp; Margin</th>
                    )}
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Quantity</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredProducts.map((product) => {
                    const margin = calculateMarginPercent(product);
                    return (
                      <tr
                        key={product.id}
                        className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {product.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {product.sku} &bull; {product.supplier}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                          {product.category}
                        </td>

                        {keyFields.map((field) => {
                          const formatted = formatMetaValue(product, field);
                          return (
                            <td
                              key={field.key}
                              className="px-4 py-3.5 whitespace-nowrap"
                            >
                              <span
                                className={
                                  formatted.expiryTone === "expired"
                                    ? "font-semibold text-rose-600 dark:text-rose-400"
                                    : formatted.expiryTone === "soon"
                                      ? "font-semibold text-amber-600 dark:text-amber-400"
                                      : "text-slate-700 dark:text-slate-300"
                                }
                              >
                                {formatted.text}
                              </span>
                            </td>
                          );
                        })}

                        <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatCurrency(product.sellingPrice)}
                        </td>

                        {showCostColumns && (
                          <td className="px-4 py-3.5 tabular-nums">
                            <p className="font-medium text-slate-800 dark:text-slate-200">
                              {formatCurrency(product.costPrice)}
                            </p>
                            <p className="text-xs text-emerald-600 dark:text-emerald-400">
                              {margin}% margin
                            </p>
                          </td>
                        )}

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StockStatusBadge product={product} />
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-[#F8FAFC] dark:border-slate-700 dark:bg-[#0F172A]">
                            <button
                              type="button"
                              disabled={product.quantity === 0}
                              onClick={() =>
                                adjustStock(
                                  product.id,
                                  -1,
                                  "OUT",
                                  "Quick stepper adjustment"
                                )
                              }
                              aria-label={`Decrease quantity for ${product.name}`}
                              className="p-1.5 text-slate-600 transition-colors hover:text-slate-900 disabled:opacity-40 dark:text-slate-300 dark:hover:text-white"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[2.25rem] px-1 text-center text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                              {product.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                adjustStock(
                                  product.id,
                                  1,
                                  "IN",
                                  "Quick stepper adjustment"
                                )
                              }
                              aria-label={`Increase quantity for ${product.name}`}
                              className="p-1.5 text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              aria-label={`Edit ${product.name}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#4F46E5] dark:border-slate-700 dark:text-slate-200 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>

                            {allowDelete && (
                              <button
                                type="button"
                                onClick={() => handleDelete(product)}
                                aria-label={`Delete ${product.name}`}
                                className="inline-flex items-center rounded-lg border border-rose-200 p-1.5 text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/15"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="space-y-3 md:hidden">
            {filteredProducts.map((product) => {
              const margin = calculateMarginPercent(product);
              return (
                <article
                  key={product.id}
                  className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-4 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-slate-900 dark:text-white">
                        {product.name}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {product.sku} &bull; {product.category}
                      </p>
                    </div>
                    <StockStatusBadge product={product} />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs dark:bg-[#0F172A]">
                    {keyFields.map((field) => {
                      const formatted = formatMetaValue(product, field);
                      return (
                        <div key={field.key}>
                          <p className="text-slate-500 dark:text-slate-400">
                            {field.label}
                          </p>
                          <p
                            className={`mt-0.5 font-semibold ${
                              formatted.expiryTone === "expired"
                                ? "text-rose-600 dark:text-rose-400"
                                : formatted.expiryTone === "soon"
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-slate-800 dark:text-slate-200"
                            }`}
                          >
                            {formatted.text}
                          </p>
                        </div>
                      );
                    })}

                    <div>
                      <p className="text-slate-500 dark:text-slate-400">
                        Selling Price
                      </p>
                      <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(product.sellingPrice)}
                      </p>
                    </div>

                    {showCostColumns && (
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">
                          Cost &amp; Margin
                        </p>
                        <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                          {formatCurrency(product.costPrice)}{" "}
                          <span className="text-emerald-600 dark:text-emerald-400">
                            ({margin}%)
                          </span>
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-[#F8FAFC] dark:border-slate-700 dark:bg-[#0F172A]">
                      <button
                        type="button"
                        disabled={product.quantity === 0}
                        onClick={() =>
                          adjustStock(
                            product.id,
                            -1,
                            "OUT",
                            "Quick stepper adjustment"
                          )
                        }
                        aria-label={`Decrease quantity for ${product.name}`}
                        className="p-2 text-slate-600 disabled:opacity-40 dark:text-slate-300"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[2.5rem] px-1 text-center text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {product.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          adjustStock(
                            product.id,
                            1,
                            "IN",
                            "Quick stepper adjustment"
                          )
                        }
                        aria-label={`Increase quantity for ${product.name}`}
                        className="p-2 text-slate-600 dark:text-slate-300"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(product)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>

                      {allowDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          aria-label={`Delete ${product.name}`}
                          className="inline-flex items-center rounded-xl border border-rose-200 p-2 text-rose-600 dark:border-rose-500/30 dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {modalOpen && (
        <ProductModal
          key={editingProduct?.id ?? "new"}
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingProduct(null);
          }}
          product={editingProduct}
        />
      )}
    </div>
  );
}
