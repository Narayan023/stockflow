"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import {
  CustomFieldConfig,
  CustomFieldKey,
  Product,
  ProductMeta,
  StoreTypeId,
} from "@/types/inventory";

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  product?: Product | null;
}

const STORE_TYPE_SECTION_TITLES: Record<StoreTypeId, string> = {
  medical: "Medical Details",
  grocery: "Grocery Details",
  electronics: "Electronics Details",
  apparel: "Apparel Details",
  general: "General Details",
};

type FormErrors = Partial<
  Record<
    | "name"
    | "sku"
    | "category"
    | "sellingPrice"
    | "costPrice"
    | "quantity"
    | "minStock"
    | "supplier"
    | CustomFieldKey,
    string
  >
>;

function buildInitialMetaState(
  fields: CustomFieldConfig[],
  existingMeta?: ProductMeta
): Record<string, string | boolean> {
  const initial: Record<string, string | boolean> = {};
  for (const field of fields) {
    const existing = existingMeta?.[field.key];
    if (field.inputType === "boolean") {
      initial[field.key] = Boolean(existing);
    } else if (existing !== undefined && existing !== null) {
      initial[field.key] = String(existing);
    } else {
      initial[field.key] = "";
    }
  }
  return initial;
}

export function ProductModal({ isOpen, onClose, product }: ProductModalProps) {
  const {
    activeStore,
    activeStoreConfig,
    settings,
    addProduct,
    updateProduct,
    adjustStock,
  } = useInventory();

  const isEditMode = Boolean(product);
  const showCostField = !isEditMode || !settings.hideCostFromStaff;

  const categories = useMemo(() => {
    const base = activeStoreConfig?.categories ?? [];
    if (product?.category && !base.includes(product.category)) {
      return [product.category, ...base];
    }
    return base;
  }, [activeStoreConfig, product]);

  const fields = useMemo(
    () => activeStoreConfig?.fields ?? [],
    [activeStoreConfig]
  );

  const [name, setName] = useState(product?.name ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [category, setCategory] = useState(
    product?.category ?? categories[0] ?? ""
  );
  const [sellingPrice, setSellingPrice] = useState(
    product ? String(product.sellingPrice) : ""
  );
  const [costPrice, setCostPrice] = useState(
    product ? String(product.costPrice) : ""
  );
  const [quantity, setQuantity] = useState(
    product ? String(product.quantity) : "0"
  );
  const [minStock, setMinStock] = useState(
    product ? String(product.minStock) : "5"
  );
  const [supplier, setSupplier] = useState(product?.supplier ?? "");
  const [metaValues, setMetaValues] = useState<
    Record<string, string | boolean>
  >(() => buildInitialMetaState(fields, product?.meta));
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const sectionTitle = activeStore
    ? STORE_TYPE_SECTION_TITLES[activeStore.type]
    : "Store Details";

  const handleMetaChange = (key: CustomFieldKey, value: string | boolean) => {
    setMetaValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validateAndSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};

    if (!name.trim()) {
      nextErrors.name = "Product name is required.";
    }
    if (!sku.trim()) {
      nextErrors.sku = "SKU is required.";
    }
    if (!category.trim()) {
      nextErrors.category = "Please select a category.";
    }
    if (!supplier.trim()) {
      nextErrors.supplier = "Supplier name is required.";
    }

    const parsedSelling = Number(sellingPrice);
    if (
      sellingPrice.trim() === "" ||
      Number.isNaN(parsedSelling) ||
      parsedSelling < 0
    ) {
      nextErrors.sellingPrice = "Enter a valid selling price (0 or more).";
    }

    let parsedCost = product?.costPrice ?? 0;
    if (showCostField) {
      parsedCost = Number(costPrice);
      if (costPrice.trim() === "" || Number.isNaN(parsedCost) || parsedCost < 0) {
        nextErrors.costPrice = "Enter a valid cost price (0 or more).";
      }
    }

    const parsedQty = Number(quantity);
    if (
      quantity.trim() === "" ||
      !Number.isInteger(parsedQty) ||
      parsedQty < 0
    ) {
      nextErrors.quantity = "Quantity must be a whole number (0 or more).";
    }

    const parsedMinStock = Number(minStock);
    if (
      minStock.trim() === "" ||
      !Number.isInteger(parsedMinStock) ||
      parsedMinStock < 0
    ) {
      nextErrors.minStock = "Min stock must be a whole number (0 or more).";
    }

    const nextMeta: ProductMeta = { ...(product?.meta ?? {}) };
    for (const field of fields) {
      const rawVal = metaValues[field.key];
      if (field.inputType === "boolean") {
        (nextMeta as Record<string, unknown>)[field.key] = Boolean(rawVal);
      } else if (field.inputType === "number") {
        const str = typeof rawVal === "string" ? rawVal.trim() : "";
        if (str === "") {
          delete (nextMeta as Record<string, unknown>)[field.key];
        } else {
          const num = Number(str);
          if (Number.isNaN(num) || num < 0) {
            nextErrors[field.key] = `${field.label} must be 0 or greater.`;
          } else {
            (nextMeta as Record<string, unknown>)[field.key] = num;
          }
        }
      } else {
        const str = typeof rawVal === "string" ? rawVal.trim() : "";
        if (str === "") {
          delete (nextMeta as Record<string, unknown>)[field.key];
        } else {
          (nextMeta as Record<string, unknown>)[field.key] = str;
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (isEditMode && product) {
      updateProduct(product.id, {
        name: name.trim(),
        sku: sku.trim(),
        category: category.trim(),
        sellingPrice: parsedSelling,
        costPrice: showCostField ? parsedCost : product.costPrice,
        minStock: parsedMinStock,
        supplier: supplier.trim(),
        meta: nextMeta,
      });

      const qtyDelta = parsedQty - product.quantity;
      if (qtyDelta !== 0) {
        adjustStock(
          product.id,
          qtyDelta,
          "ADJUST",
          "Updated quantity in product editor"
        );
      }
    } else {
      addProduct({
        name: name.trim(),
        sku: sku.trim(),
        category: category.trim(),
        sellingPrice: parsedSelling,
        costPrice: parsedCost,
        quantity: parsedQty,
        minStock: parsedMinStock,
        supplier: supplier.trim(),
        meta: nextMeta,
      });
    }

    onClose();
  };

  const inputBaseClass = (hasError?: boolean) =>
    `w-full rounded-xl border px-3 py-2 text-sm text-slate-900 outline-none transition-colors bg-[#FFFFFF] dark:bg-[#0F172A] dark:text-slate-100 ${
      hasError
        ? "border-rose-400 focus:border-rose-500 dark:border-rose-500"
        : "border-slate-200 focus:border-[#4F46E5] dark:border-slate-700 dark:focus:border-indigo-400"
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-2xl dark:border-slate-800 dark:bg-[#1E293B]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="product-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {isEditMode ? "Edit Product" : "Add New Product"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeStore?.name ?? "Store"} &bull;{" "}
              {activeStoreConfig?.label ?? "Inventory"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={validateAndSubmit}
          noValidate
          className="flex-1 overflow-y-auto px-6 py-5 space-y-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="prod-name"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Product Name *
              </label>
              <input
                id="prod-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="e.g., Amoxicillin 500mg Capsules"
                className={inputBaseClass(Boolean(errors.name))}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="prod-sku"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                SKU *
              </label>
              <input
                id="prod-sku"
                type="text"
                value={sku}
                onChange={(e) => {
                  setSku(e.target.value);
                  setErrors((prev) => ({ ...prev, sku: undefined }));
                }}
                placeholder="e.g., MED-AMX-500"
                className={inputBaseClass(Boolean(errors.sku))}
              />
              {errors.sku && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.sku}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="prod-category"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Category *
              </label>
              <select
                id="prod-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setErrors((prev) => ({ ...prev, category: undefined }));
                }}
                className={inputBaseClass(Boolean(errors.category))}
              >
                <option value="">Select category...</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.category}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="prod-selling-price"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Selling Price ({settings.currencySymbol}) *
              </label>
              <input
                id="prod-selling-price"
                type="number"
                step="0.01"
                min="0"
                value={sellingPrice}
                onChange={(e) => {
                  setSellingPrice(e.target.value);
                  setErrors((prev) => ({ ...prev, sellingPrice: undefined }));
                }}
                placeholder="0.00"
                className={inputBaseClass(Boolean(errors.sellingPrice))}
              />
              {errors.sellingPrice && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.sellingPrice}
                </p>
              )}
            </div>

            {showCostField && (
              <div>
                <label
                  htmlFor="prod-cost-price"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Cost Price ({settings.currencySymbol}) *
                </label>
                <input
                  id="prod-cost-price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={costPrice}
                  onChange={(e) => {
                    setCostPrice(e.target.value);
                    setErrors((prev) => ({ ...prev, costPrice: undefined }));
                  }}
                  placeholder="0.00"
                  className={inputBaseClass(Boolean(errors.costPrice))}
                />
                {errors.costPrice && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    {errors.costPrice}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="prod-quantity"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Quantity *
              </label>
              <input
                id="prod-quantity"
                type="number"
                step="1"
                min="0"
                value={quantity}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  setErrors((prev) => ({ ...prev, quantity: undefined }));
                }}
                className={inputBaseClass(Boolean(errors.quantity))}
              />
              {errors.quantity && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.quantity}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="prod-min-stock"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Min Stock Threshold *
              </label>
              <input
                id="prod-min-stock"
                type="number"
                step="1"
                min="0"
                value={minStock}
                onChange={(e) => {
                  setMinStock(e.target.value);
                  setErrors((prev) => ({ ...prev, minStock: undefined }));
                }}
                className={inputBaseClass(Boolean(errors.minStock))}
              />
              {errors.minStock && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.minStock}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="prod-supplier"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Supplier *
              </label>
              <input
                id="prod-supplier"
                type="text"
                value={supplier}
                onChange={(e) => {
                  setSupplier(e.target.value);
                  setErrors((prev) => ({ ...prev, supplier: undefined }));
                }}
                placeholder="e.g., MedCore Pharma"
                className={inputBaseClass(Boolean(errors.supplier))}
              />
              {errors.supplier && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.supplier}
                </p>
              )}
            </div>
          </div>

          {/* Dynamic Store-Type Details */}
          {fields.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-[#0F172A]/60">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-300">
                {sectionTitle}
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {fields.map((field) => {
                  const fieldId = `meta-${field.key}`;
                  const value = metaValues[field.key];
                  const errorMsg = errors[field.key];

                  if (field.inputType === "boolean") {
                    return (
                      <div
                        key={field.key}
                        className="flex items-center gap-2.5 sm:col-span-2 pt-1"
                      >
                        <input
                          id={fieldId}
                          type="checkbox"
                          checked={Boolean(value)}
                          onChange={(e) =>
                            handleMetaChange(field.key, e.target.checked)
                          }
                          className="h-4 w-4 rounded border-slate-300 text-[#4F46E5] focus:ring-[#4F46E5]"
                        />
                        <label
                          htmlFor={fieldId}
                          className="text-sm font-medium text-slate-700 dark:text-slate-200"
                        >
                          {field.label}
                        </label>
                      </div>
                    );
                  }

                  if (field.inputType === "select") {
                    return (
                      <div key={field.key}>
                        <label
                          htmlFor={fieldId}
                          className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {field.label}
                        </label>
                        <select
                          id={fieldId}
                          value={typeof value === "string" ? value : ""}
                          onChange={(e) =>
                            handleMetaChange(field.key, e.target.value)
                          }
                          className={inputBaseClass(Boolean(errorMsg))}
                        >
                          <option value="">Select {field.label}...</option>
                          {(field.options ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        {errorMsg && (
                          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {errorMsg}
                          </p>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div key={field.key}>
                      <label
                        htmlFor={fieldId}
                        className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {field.label}
                      </label>
                      <input
                        id={fieldId}
                        type={field.inputType}
                        min={field.inputType === "number" ? "0" : undefined}
                        value={typeof value === "string" ? value : ""}
                        onChange={(e) =>
                          handleMetaChange(field.key, e.target.value)
                        }
                        className={inputBaseClass(Boolean(errorMsg))}
                      />
                      {errorMsg && (
                        <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                          {errorMsg}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              {isEditMode ? "Save Changes" : "Add Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
