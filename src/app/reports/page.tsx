"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
  Upload,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import { CustomFieldConfig, Product, ProductMeta } from "@/types/inventory";

function escapeCsvCell(value: string | number | boolean | undefined): string {
  if (value === undefined || value === null) {
    return "";
  }
  const str = String(value);
  if (
    str.includes(",") ||
    str.includes('"') ||
    str.includes("\n") ||
    str.includes("\r")
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  const cleanText = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < cleanText.length; i += 1) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentCell += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if (char === "\r" && nextChar === "\n") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = "";
      i += 1;
    } else if (char === "\n" || char === "\r") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += char;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((cell) => cell !== "")) {
    rows.push(currentRow);
  }

  return rows;
}

function normalizeHeaderKey(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function buildCsvFromItems(
  items: {
    sku: string;
    name: string;
    category: string;
    quantity: number;
    minStock: number;
    sellingPrice: number;
    costPrice: number;
    supplier: string;
    meta?: ProductMeta;
  }[],
  fields: CustomFieldConfig[],
  includeCostPrice: boolean
): string {
  const headers = [
    "SKU",
    "Name",
    "Category",
    "Qty",
    "MinStock",
    "SellingPrice",
    ...(includeCostPrice ? ["CostPrice"] : []),
    "Supplier",
    ...fields.map((field) => field.key),
  ];

  const dataRows = items.map((item) => {
    const baseCells = [
      item.sku,
      item.name,
      item.category,
      item.quantity,
      item.minStock,
      item.sellingPrice,
      ...(includeCostPrice ? [item.costPrice] : []),
      item.supplier,
    ];
    const metaCells = fields.map((field) => item.meta?.[field.key]);
    return [...baseCells, ...metaCells].map(escapeCsvCell).join(",");
  });

  return [headers.map(escapeCsvCell).join(","), ...dataRows].join("\r\n");
}

export default function ReportsPage() {
  const {
    activeStore,
    activeStoreConfig,
    products,
    settings,
    isHydrated,
    addProduct,
    formatCurrency,
  } = useInventory();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const fields = useMemo(
    () => activeStoreConfig?.fields ?? [],
    [activeStoreConfig]
  );

  const includeCostPrice = !settings.hideCostFromStaff;

  const purchaseOrderGroups = useMemo(() => {
    const lowStock = products.filter(
      (product) => product.quantity <= product.minStock
    );
    const bySupplier = new Map<
      string,
      { product: Product; suggestedOrderQty: number }[]
    >();

    for (const product of lowStock) {
      const supplierKey = product.supplier.trim() || "Unassigned Supplier";
      const suggestedOrderQty = Math.max(
        product.minStock * 2 - product.quantity,
        product.minStock
      );
      const list = bySupplier.get(supplierKey) ?? [];
      list.push({ product, suggestedOrderQty });
      bySupplier.set(supplierKey, list);
    }

    return Array.from(bySupplier.entries())
      .map(([supplier, items]) => ({
        supplier,
        items: items.sort((a, b) =>
          a.product.name.localeCompare(b.product.name)
        ),
        totalOrderUnits: items.reduce(
          (sum, item) => sum + item.suggestedOrderQty,
          0
        ),
        estimatedCost: items.reduce(
          (sum, item) => sum + item.suggestedOrderQty * item.product.costPrice,
          0
        ),
      }))
      .sort((a, b) => a.supplier.localeCompare(b.supplier));
  }, [products]);

  const totalPurchaseOrderUnits = useMemo(
    () =>
      purchaseOrderGroups.reduce((sum, group) => sum + group.totalOrderUnits, 0),
    [purchaseOrderGroups]
  );

  const totalPurchaseOrderCost = useMemo(
    () =>
      purchaseOrderGroups.reduce((sum, group) => sum + group.estimatedCost, 0),
    [purchaseOrderGroups]
  );

  const handleExportCsv = () => {
    const storeSlug = (activeStore?.name ?? "store")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const csv = buildCsvFromItems(products, fields, includeCostPrice);
    downloadCsvFile(`stockflow-${storeSlug}-inventory.csv`, csv);
  };

  const handleDownloadSampleCsv = () => {
    const presetSeeds = (activeStoreConfig?.seedProducts ?? []).slice(0, 2);
    const sampleItems = presetSeeds.map((seed, index) => ({
      ...seed,
      sku: `${seed.sku}-IMP${index + 1}`,
    }));
    const csv = buildCsvFromItems(sampleItems, fields, includeCostPrice);
    const typeSlug = activeStore?.type ?? "general";
    downloadCsvFile(`stockflow-${typeSlug}-sample.csv`, csv);
  };

  const handleImportCsv = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const rows = parseCsvRows(text);

      if (rows.length < 2) {
        setImportStatus({
          tone: "error",
          message:
            "CSV file must include a header row and at least one product row.",
        });
        return;
      }

      const headers = rows[0].map(normalizeHeaderKey);
      const findIndex = (...aliases: string[]) =>
        headers.findIndex((h) => aliases.includes(h));

      const idxSku = findIndex("sku");
      const idxName = findIndex("name", "productname", "product");
      const idxCategory = findIndex("category");
      const idxQty = findIndex("qty", "quantity", "stock");
      const idxMinStock = findIndex("minstock", "minimumstock", "reorderlevel");
      const idxSelling = findIndex("sellingprice", "price", "retailprice");
      const idxCost = findIndex("costprice", "cost");
      const idxSupplier = findIndex("supplier", "vendor");

      if (idxSku === -1 || idxName === -1) {
        setImportStatus({
          tone: "error",
          message:
            "CSV headers must include at least 'SKU' and 'Name'. Download the sample CSV for the expected format.",
        });
        return;
      }

      const fieldIndexMap = fields.map((field) => ({
        field,
        index: findIndex(
          normalizeHeaderKey(field.key),
          normalizeHeaderKey(field.label)
        ),
      }));

      let importedCount = 0;
      let skippedCount = 0;

      for (const row of rows.slice(1)) {
        const sku = row[idxSku]?.trim() ?? "";
        const name = row[idxName]?.trim() ?? "";
        if (!sku || !name) {
          skippedCount += 1;
          continue;
        }

        const category =
          (idxCategory !== -1 ? row[idxCategory]?.trim() : "") ||
          activeStoreConfig?.categories[0] ||
          "General";

        const rawQty = idxQty !== -1 ? Number(row[idxQty]) : 0;
        const rawMinStock = idxMinStock !== -1 ? Number(row[idxMinStock]) : 5;
        const rawSelling = idxSelling !== -1 ? Number(row[idxSelling]) : 0;
        const rawCost = idxCost !== -1 ? Number(row[idxCost]) : 0;

        if (
          Number.isNaN(rawQty) ||
          rawQty < 0 ||
          Number.isNaN(rawMinStock) ||
          rawMinStock < 0 ||
          Number.isNaN(rawSelling) ||
          rawSelling < 0 ||
          Number.isNaN(rawCost) ||
          rawCost < 0
        ) {
          skippedCount += 1;
          continue;
        }

        const supplier =
          (idxSupplier !== -1 ? row[idxSupplier]?.trim() : "") ||
          "Imported Supplier";

        const meta: ProductMeta = {};
        for (const { field, index } of fieldIndexMap) {
          if (index === -1) continue;
          const cellVal = row[index]?.trim() ?? "";
          if (!cellVal && field.inputType !== "boolean") continue;

          if (field.inputType === "boolean") {
            (meta as Record<string, unknown>)[field.key] =
              cellVal.toLowerCase() === "true" ||
              cellVal.toLowerCase() === "yes" ||
              cellVal === "1";
          } else if (field.inputType === "number") {
            const num = Number(cellVal);
            if (!Number.isNaN(num) && num >= 0) {
              (meta as Record<string, unknown>)[field.key] = num;
            }
          } else {
            (meta as Record<string, unknown>)[field.key] = cellVal;
          }
        }

        addProduct({
          sku,
          name,
          category,
          quantity: Math.round(rawQty),
          minStock: Math.round(rawMinStock),
          sellingPrice: rawSelling,
          costPrice: rawCost,
          supplier,
          meta: Object.keys(meta).length > 0 ? meta : undefined,
        });
        importedCount += 1;
      }

      if (importedCount === 0) {
        setImportStatus({
          tone: "error",
          message: `No valid rows were imported (${skippedCount} skipped).`,
        });
      } else {
        setImportStatus({
          tone: "success",
          message: `Imported ${importedCount} product${importedCount === 1 ? "" : "s"} into ${activeStore?.name ?? "active store"}${skippedCount > 0 ? ` (${skippedCount} skipped)` : ""}.`,
        });
      }
    } catch {
      setImportStatus({
        tone: "error",
        message: "Failed to read the selected CSV file.",
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  if (!isHydrated) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-52 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-44 rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]" />
          <div className="h-44 rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]" />
        </div>
        <div className="h-72 rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="print:hidden">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Reports &amp; CSV
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Export or bulk-import inventory data and generate printable restock
          purchase orders for{" "}
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {activeStore?.name ?? "Active Store"}
          </span>
        </p>
      </div>

      {/* Export & Import Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 print:hidden">
        {/* Export Inventory CSV */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Export Inventory CSV
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {products.length} products &bull; includes{" "}
                  {activeStoreConfig?.label ?? "store"} fields
                </p>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              Downloads a spreadsheet-ready <code>.csv</code> snapshot of{" "}
              <span className="font-medium">{activeStore?.name}</span>
              {settings.hideCostFromStaff
                ? " (cost prices excluded per staff permissions)."
                : " including cost prices and dynamic fields."}
            </p>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={products.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export CSV ({products.length} items)
            </button>
          </div>
        </section>

        {/* Import Inventory CSV */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Import Inventory CSV
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bulk-add products matching {activeStoreConfig?.label} schema
                </p>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              Upload a CSV with <code>SKU</code>, <code>Name</code>,{" "}
              <code>Category</code>, <code>Qty</code>, <code>MinStock</code>,{" "}
              <code>SellingPrice</code>, <code>Supplier</code>, and optional
              custom fields.
            </p>
          </div>

          <div className="mt-5 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700">
                <Upload className="h-4 w-4" />
                <span>Choose CSV File</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleImportCsv}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download Sample CSV
              </button>
            </div>

            {importStatus && (
              <p
                role="status"
                className={`rounded-xl px-3 py-2 text-xs font-medium ${
                  importStatus.tone === "success"
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                }`}
              >
                {importStatus.message}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Printable Restock Purchase Order */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B] print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Restock Purchase Order — {activeStore?.name ?? "Store"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Low &amp; out-of-stock items grouped by supplier &bull; Total
              suggested order: {totalPurchaseOrderUnits} units
              {includeCostPrice &&
                ` • Est. Cost: ${formatCurrency(totalPurchaseOrderCost)}`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={purchaseOrderGroups.length === 0}
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:border-[#4F46E5] hover:bg-indigo-50 hover:text-[#4F46E5] disabled:opacity-50 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:hover:border-indigo-400 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300 print:hidden"
          >
            <Printer className="h-4 w-4" />
            Print Purchase Order
          </button>
        </div>

        {purchaseOrderGroups.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <CheckCircle2 className="h-9 w-9 text-emerald-500" />
            <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              No restock purchase order needed
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              All products in {activeStore?.name} are currently above their
              minimum stock thresholds.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            {purchaseOrderGroups.map((group) => (
              <div
                key={group.supplier}
                className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F8FAFC] px-4 py-3 dark:border-slate-800 dark:bg-[#0F172A]/60">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Supplier: {group.supplier}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {group.items.length} line item
                      {group.items.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="text-right text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span>Order Units: {group.totalOrderUnits}</span>
                    {includeCostPrice && (
                      <span className="ml-3 text-[#4F46E5] dark:text-indigo-300">
                        Subtotal: {formatCurrency(group.estimatedCost)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="px-4 py-2.5">SKU</th>
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5">Current Qty</th>
                        <th className="px-4 py-2.5">Min Stock</th>
                        <th className="px-4 py-2.5">Suggested Order</th>
                        {includeCostPrice && (
                          <th className="px-4 py-2.5 text-right">
                            Est. Line Cost
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {group.items.map(({ product, suggestedOrderQty }) => (
                        <tr key={product.id}>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                            {product.sku}
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-slate-900 dark:text-white">
                              {product.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {product.category}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 tabular-nums">
                            <span
                              className={`font-semibold ${
                                product.quantity === 0
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-amber-600 dark:text-amber-400"
                              }`}
                            >
                              {product.quantity}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                            {product.minStock}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums font-bold text-[#4F46E5] dark:text-indigo-300">
                            +{suggestedOrderQty}
                          </td>
                          {includeCostPrice && (
                            <td className="px-4 py-2.5 text-right tabular-nums font-medium text-slate-800 dark:text-slate-200">
                              {formatCurrency(
                                suggestedOrderQty * product.costPrice
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
