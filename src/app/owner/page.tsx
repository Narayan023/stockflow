"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Cpu,
  Delete,
  DollarSign,
  KeyRound,
  Lock,
  PackageX,
  Plus,
  RotateCcw,
  ShieldCheck,
  Shirt,
  ShoppingBasket,
  Stethoscope,
  Store,
  TrendingUp,
} from "lucide-react";
import { STORE_TYPES } from "@/config/storeTypes";
import { useInventory } from "@/context/InventoryContext";
import {
  CurrencySymbol,
  Product,
  StoreProfile,
  StoreTypeId,
} from "@/types/inventory";

type OwnerTab = "valuation" | "stores" | "radar" | "security";

const OWNER_SESSION_KEY = "stockflow_owner_unlocked";
const ownerSessionListeners = new Set<() => void>();

function subscribeOwnerSession(listener: () => void): () => void {
  ownerSessionListeners.add(listener);
  return () => {
    ownerSessionListeners.delete(listener);
  };
}

function getClientOwnerUnlocked(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.sessionStorage.getItem(OWNER_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

function getServerOwnerUnlocked(): boolean {
  return false;
}

function setOwnerUnlocked(unlocked: boolean): void {
  if (typeof window !== "undefined") {
    try {
      if (unlocked) {
        window.sessionStorage.setItem(OWNER_SESSION_KEY, "true");
      } else {
        window.sessionStorage.removeItem(OWNER_SESSION_KEY);
      }
    } catch {
      // Ignore storage errors.
    }
  }
  ownerSessionListeners.forEach((listener) => listener());
}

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

const STORE_TYPE_CARDS: {
  id: StoreTypeId;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "medical", shortLabel: "Medical / Pharmacy", icon: Stethoscope },
  { id: "grocery", shortLabel: "Grocery", icon: ShoppingBasket },
  { id: "electronics", shortLabel: "Electronics", icon: Cpu },
  { id: "apparel", shortLabel: "Apparel", icon: Shirt },
  { id: "general", shortLabel: "General Retail", icon: Store },
];

const CURRENCY_OPTIONS: { symbol: CurrencySymbol; label: string }[] = [
  { symbol: "$", label: "$ USD" },
  { symbol: "₹", label: "₹ INR" },
  { symbol: "€", label: "€ EUR" },
  { symbol: "£", label: "£ GBP" },
];

function StoreSetupTab({
  activeStore,
  currencySymbol,
  onSaveActiveStore,
  onCreateStore,
  onCurrencyChange,
}: {
  activeStore: StoreProfile | null;
  currencySymbol: CurrencySymbol;
  onSaveActiveStore: (
    name: string,
    type: StoreTypeId,
    loadSampleItems: boolean
  ) => void;
  onCreateStore: (name: string, type: StoreTypeId, seedDemo: boolean) => void;
  onCurrencyChange: (symbol: CurrencySymbol) => void;
}) {
  const [storeName, setStoreName] = useState(activeStore?.name ?? "");
  const [storeType, setStoreType] = useState<StoreTypeId>(
    activeStore?.type ?? "general"
  );
  const [loadSamplesOnSwitch, setLoadSamplesOnSwitch] = useState(false);
  const [storeFeedback, setStoreFeedback] = useState<string | null>(null);

  const [newStoreName, setNewStoreName] = useState("");
  const [newStoreType, setNewStoreType] = useState<StoreTypeId>("grocery");
  const [seedNewStoreDemo, setSeedNewStoreDemo] = useState(true);
  const [newStoreError, setNewStoreError] = useState<string | null>(null);
  const [newStoreSuccess, setNewStoreSuccess] = useState<string | null>(null);

  const handleSaveStore = (event: React.FormEvent) => {
    event.preventDefault();
    if (!storeName.trim()) {
      setStoreFeedback("Store name cannot be empty.");
      return;
    }
    onSaveActiveStore(storeName.trim(), storeType, loadSamplesOnSwitch);
    setLoadSamplesOnSwitch(false);
    setStoreFeedback(
      `Updated active store to "${storeName.trim()}" (${STORE_TYPES[storeType].label}).`
    );
  };

  const handleCreateStore = (event: React.FormEvent) => {
    event.preventDefault();
    setNewStoreError(null);
    setNewStoreSuccess(null);
    if (!newStoreName.trim()) {
      setNewStoreError("Please enter a name for the new store or branch.");
      return;
    }
    const createdName = newStoreName.trim();
    onCreateStore(createdName, newStoreType, seedNewStoreDemo);
    setNewStoreName("");
    setNewStoreSuccess(`Created and switched to "${createdName}".`);
  };

  return (
    <div className="space-y-6">
      {/* Edit Active Store */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Active Store Configuration
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Rename the active branch or switch its preset workflow template
          </p>
        </div>

        <form onSubmit={handleSaveStore} className="space-y-5">
          <div>
            <label
              htmlFor="active-store-name"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Active Store Name
            </label>
            <input
              id="active-store-name"
              type="text"
              value={storeName}
              onChange={(e) => {
                setStoreName(e.target.value);
                setStoreFeedback(null);
              }}
              className="w-full max-w-md rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Store Type Preset
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {STORE_TYPE_CARDS.map((card) => {
                const Icon = card.icon;
                const preset = STORE_TYPES[card.id];
                const selected = storeType === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      setStoreType(card.id);
                      setStoreFeedback(null);
                    }}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                      selected
                        ? "border-[#4F46E5] bg-indigo-50/70 ring-1 ring-[#4F46E5] dark:border-indigo-400 dark:bg-indigo-500/15 dark:ring-indigo-400"
                        : "border-slate-200 bg-[#F8FAFC] hover:border-slate-300 dark:border-slate-700 dark:bg-[#0F172A] dark:hover:border-slate-600"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                          selected
                            ? "bg-[#4F46E5] text-white"
                            : "bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      {selected && (
                        <Check className="h-4 w-4 text-[#4F46E5] dark:text-indigo-300" />
                      )}
                    </div>
                    <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                      {card.shortLabel}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {preset.fields.length} custom fields
                      {preset.enableExpiryAlerts ? " • Expiry alerts" : ""}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={loadSamplesOnSwitch}
              onChange={(e) => setLoadSamplesOnSwitch(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#4F46E5] focus:ring-[#4F46E5]"
            />
            <span>
              Load {STORE_TYPES[storeType].label} sample items into this store
              when saving
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              Save Store Settings
            </button>
            {storeFeedback && (
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {storeFeedback}
              </span>
            )}
          </div>
        </form>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Add New Store / Branch */}
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="mb-4 flex items-center gap-2">
            <Plus className="h-5 w-5 text-[#4F46E5] dark:text-indigo-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Add New Store / Branch
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create another store under your owner account
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateStore} className="space-y-4">
            <div>
              <label
                htmlFor="new-store-name"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Store Name
              </label>
              <input
                id="new-store-name"
                type="text"
                value={newStoreName}
                onChange={(e) => {
                  setNewStoreName(e.target.value);
                  setNewStoreError(null);
                }}
                placeholder="e.g., FreshMart Downtown"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
              />
            </div>

            <div>
              <label
                htmlFor="new-store-type"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Store Type
              </label>
              <select
                id="new-store-type"
                value={newStoreType}
                onChange={(e) => setNewStoreType(e.target.value as StoreTypeId)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
              >
                {STORE_TYPE_CARDS.map((card) => (
                  <option key={card.id} value={card.id}>
                    {STORE_TYPES[card.id].label}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={seedNewStoreDemo}
                onChange={(e) => setSeedNewStoreDemo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#4F46E5] focus:ring-[#4F46E5]"
              />
              <span>Pre-fill with sample demo items</span>
            </label>

            {newStoreError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {newStoreError}
              </p>
            )}
            {newStoreSuccess && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {newStoreSuccess}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Create &amp; Switch Store
            </button>
          </form>
        </section>

        {/* Global Currency Selector */}
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="mb-4 flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-[#4F46E5] dark:text-indigo-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Global Currency Symbol
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Applies across all stores, reports, and catalog prices
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
            {CURRENCY_OPTIONS.map((option) => {
              const active = currencySymbol === option.symbol;
              return (
                <button
                  key={option.symbol}
                  type="button"
                  onClick={() => onCurrencyChange(option.symbol)}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                    active
                      ? "border-[#4F46E5] bg-indigo-50 text-[#4F46E5] dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>{option.label}</span>
                  {active && <Check className="h-4 w-4" />}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function OwnerPage() {
  const {
    activeStore,
    activeStoreConfig,
    products,
    settings,
    isHydrated,
    addStore,
    updateActiveStore,
    addProduct,
    adjustStock,
    updateSettings,
    resetDemoData,
    formatCurrency,
  } = useInventory();

  const isUnlocked = useSyncExternalStore(
    subscribeOwnerSession,
    getClientOwnerUnlocked,
    getServerOwnerUnlocked
  );

  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<OwnerTab>("valuation");

  // Security tab form states
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinChangeError, setPinChangeError] = useState<string | null>(null);
  const [pinChangeSuccess, setPinChangeSuccess] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const valuationMetrics = useMemo(() => {
    const capitalInvested = products.reduce(
      (sum, item) => sum + item.costPrice * item.quantity,
      0
    );
    const projectedRevenue = products.reduce(
      (sum, item) => sum + item.sellingPrice * item.quantity,
      0
    );
    const netProfit = projectedRevenue - capitalInvested;
    const avgMarginPercent =
      projectedRevenue > 0 ? (netProfit / projectedRevenue) * 100 : 0;

    let atRiskValue = 0;
    let atRiskCount = 0;
    let atRiskLabel = "Low-stock retail value";

    if (activeStoreConfig?.enableExpiryAlerts) {
      atRiskLabel = "Expired & expiring (30d) value";
      for (const item of products) {
        const days = getDaysUntilExpiry(item.meta?.expiryDate);
        if (days !== null && days <= 30 && item.quantity > 0) {
          atRiskValue += item.sellingPrice * item.quantity;
          atRiskCount += 1;
        }
      }
    } else {
      for (const item of products) {
        if (item.quantity > 0 && item.quantity <= item.minStock) {
          atRiskValue += item.sellingPrice * item.quantity;
          atRiskCount += 1;
        }
      }
    }

    const topMarginProducts = [...products]
      .map((item) => {
        const profitPerUnit = item.sellingPrice - item.costPrice;
        const marginPct =
          item.sellingPrice > 0 ? (profitPerUnit / item.sellingPrice) * 100 : 0;
        return { product: item, profitPerUnit, marginPct };
      })
      .sort((a, b) => b.marginPct - a.marginPct)
      .slice(0, 5);

    return {
      capitalInvested,
      projectedRevenue,
      netProfit,
      avgMarginPercent,
      atRiskValue,
      atRiskCount,
      atRiskLabel,
      topMarginProducts,
    };
  }, [products, activeStoreConfig]);

  const radarLists = useMemo(() => {
    const expired: { product: Product; days: number }[] = [];
    const expiringSoon: { product: Product; days: number }[] = [];

    if (activeStoreConfig?.enableExpiryAlerts) {
      for (const product of products) {
        const days = getDaysUntilExpiry(product.meta?.expiryDate);
        if (days === null) continue;
        if (days < 0) {
          expired.push({ product, days });
        } else if (days <= 30) {
          expiringSoon.push({ product, days });
        }
      }
      expired.sort((a, b) => a.days - b.days);
      expiringSoon.sort((a, b) => a.days - b.days);
    }

    const lowOrOut = products
      .filter((item) => item.quantity <= item.minStock)
      .sort((a, b) => a.quantity - b.quantity);

    return { expired, expiringSoon, lowOrOut };
  }, [products, activeStoreConfig]);

  const attemptUnlock = (candidatePin: string) => {
    if (candidatePin === settings.ownerPin) {
      setPinError(null);
      setPinInput("");
      setOwnerUnlocked(true);
    } else {
      setPinError("Incorrect PIN. Please try again.");
      setPinInput("");
    }
  };

  const handlePinKeyPress = (digit: string) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + digit;
    setPinInput(next);
    setPinError(null);
    if (next.length === 4) {
      attemptUnlock(next);
    }
  };

  const handlePinFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (pinInput.length !== 4) {
      setPinError("Enter your 4-digit Owner PIN.");
      return;
    }
    attemptUnlock(pinInput);
  };

  const handleSaveActiveStore = (
    name: string,
    type: StoreTypeId,
    loadSampleItems: boolean
  ) => {
    updateActiveStore(name, type);
    if (loadSampleItems) {
      const existingSkus = new Set(products.map((p) => p.sku.toLowerCase()));
      for (const seed of STORE_TYPES[type].seedProducts) {
        if (!existingSkus.has(seed.sku.toLowerCase())) {
          addProduct(seed);
        }
      }
    }
  };

  const handlePinChangeSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setPinChangeError(null);
    setPinChangeSuccess(null);

    if (currentPin !== settings.ownerPin) {
      setPinChangeError("Current PIN does not match.");
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setPinChangeError("New PIN must be exactly 4 digits.");
      return;
    }
    if (newPin !== confirmPin) {
      setPinChangeError("New PIN and confirmation do not match.");
      return;
    }

    updateSettings({ ownerPin: newPin });
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setPinChangeSuccess("Owner PIN updated successfully.");
  };

  if (!isHydrated) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-52 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="mx-auto h-96 max-w-md rounded-2xl border border-slate-200 bg-[#FFFFFF] dark:border-slate-800 dark:bg-[#1E293B]" />
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center py-6">
        <div className="w-full rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-sm dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
              Owner Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Enter your 4-digit Owner PIN to access margins, store setup, and
              security settings.
            </p>
          </div>

          <form onSubmit={handlePinFormSubmit} className="mt-6 space-y-4">
            {/* 4-dot visual + direct input */}
            <div>
              <label htmlFor="owner-pin-input" className="sr-only">
                4-digit Owner PIN
              </label>
              <input
                id="owner-pin-input"
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pinInput}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setPinInput(digitsOnly);
                  setPinError(null);
                  if (digitsOnly.length === 4) {
                    attemptUnlock(digitsOnly);
                  }
                }}
                placeholder="••••"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-3 text-center font-mono text-2xl tracking-[0.6em] text-slate-900 outline-none focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:focus:border-indigo-400"
              />
            </div>

            {pinError && (
              <p
                role="alert"
                className="text-center text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                {pinError}
              </p>
            )}

            {/* Numeric PIN Pad */}
            <div className="grid grid-cols-3 gap-2.5">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handlePinKeyPress(digit)}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] py-3 text-base font-semibold text-slate-800 transition-colors hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPinInput("");
                  setPinError(null);
                }}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] py-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handlePinKeyPress("0")}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] py-3 text-base font-semibold text-slate-800 transition-colors hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:hover:bg-slate-800"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPinInput((prev) => prev.slice(0, -1))}
                aria-label="Backspace"
                className="flex items-center justify-center rounded-xl border border-slate-200 bg-[#F8FAFC] py-3 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Delete className="h-4 w-4" />
              </button>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#4F46E5] py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              Unlock Owner Dashboard
            </button>
          </form>

          {settings.isDemoMode && (
            <p className="mt-4 rounded-xl bg-indigo-50/70 px-3 py-2 text-center text-xs font-medium text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
              Demo Owner PIN: 1234
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Owner Dashboard
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Unlocked
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Financial valuation, multi-store setup, expiry radar, and staff
            security for {activeStore?.name ?? "Active Store"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOwnerUnlocked(false)}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-[#1E293B] dark:text-slate-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
        >
          <Lock className="h-3.5 w-3.5" />
          Lock Owner View
        </button>
      </div>

      {/* Tab Navigation */}
      <div
        role="tablist"
        aria-label="Owner dashboard sections"
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-[#FFFFFF] p-2 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]"
      >
        {(
          [
            { id: "valuation", label: "Profit & Valuation" },
            { id: "stores", label: "Store Type & Multi-Store Setup" },
            { id: "radar", label: "Expiry & Restock Radar" },
            { id: "security", label: "Staff Permissions & Security" },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                active
                  ? "bg-[#4F46E5] text-white shadow-2xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Profit & Valuation */}
      {activeTab === "valuation" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Capital Invested
                </span>
                <DollarSign className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                {formatCurrency(valuationMetrics.capitalInvested)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Total on-hand cost basis
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Projected Revenue
                </span>
                <TrendingUp className="h-4 w-4 text-[#4F46E5] dark:text-indigo-400" />
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                {formatCurrency(valuationMetrics.projectedRevenue)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Total retail sellout value
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Projected Net Profit
                </span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  {valuationMetrics.avgMarginPercent.toFixed(1)}% Avg Margin
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                {formatCurrency(valuationMetrics.netProfit)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Projected gross profit on stock
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  At-Risk Value
                </span>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
                {formatCurrency(valuationMetrics.atRiskValue)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {valuationMetrics.atRiskLabel} ({valuationMetrics.atRiskCount}{" "}
                items)
              </p>
            </div>
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Top 5 Highest-Margin Products
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ranked by profit margin percentage in{" "}
                {activeStore?.name ?? "this store"}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-[#0F172A]/60 dark:text-slate-400">
                    <th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Cost</th>
                    <th className="px-5 py-3">Selling Price</th>
                    <th className="px-5 py-3">Profit / Unit</th>
                    <th className="px-5 py-3 text-right">Margin %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {valuationMetrics.topMarginProducts.map(
                    ({ product, profitPerUnit, marginPct }) => (
                      <tr
                        key={product.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {product.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {product.sku} &bull; {product.quantity} in stock
                          </p>
                        </td>
                        <td className="px-5 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                          {formatCurrency(product.costPrice)}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums font-medium text-slate-900 dark:text-white">
                          {formatCurrency(product.sellingPrice)}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(profitPerUnit)}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums">
                          <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                            {marginPct.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: Store Type & Multi-Store Setup */}
      {activeTab === "stores" && (
        <StoreSetupTab
          key={activeStore?.id ?? "none"}
          activeStore={activeStore}
          currencySymbol={settings.currencySymbol}
          onSaveActiveStore={handleSaveActiveStore}
          onCreateStore={(name, type, seedDemo) => {
            addStore(name, type, seedDemo);
          }}
          onCurrencyChange={(symbol) =>
            updateSettings({ currencySymbol: symbol })
          }
        />
      )}

      {/* Tab 3: Expiry & Restock Radar */}
      {activeTab === "radar" && (
        <div className="space-y-6">
          {activeStoreConfig?.enableExpiryAlerts ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Expired Items */}
              <section className="rounded-2xl border border-rose-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-rose-500/30 dark:bg-[#1E293B]">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertOctagon className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                    <div>
                      <h2 className="text-base font-semibold text-rose-900 dark:text-rose-200">
                        Expired Items
                      </h2>
                      <p className="text-xs text-rose-700/80 dark:text-rose-300/80">
                        Past expiry date — write off remaining stock
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                    {radarLists.expired.length}
                  </span>
                </div>

                {radarLists.expired.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    No expired products detected.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {radarLists.expired.map(({ product, days }) => (
                      <div
                        key={product.id}
                        className="flex flex-col gap-3 rounded-xl border border-rose-100 bg-rose-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-rose-500/20 dark:bg-rose-500/10"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {product.name}
                          </p>
                          <p className="mt-0.5 text-xs text-rose-700 dark:text-rose-300">
                            Expired {Math.abs(days)}d ago (
                            {product.meta?.expiryDate}) &bull; Qty:{" "}
                            <span className="font-bold">{product.quantity}</span>
                          </p>
                        </div>

                        {product.quantity > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              adjustStock(
                                product.id,
                                -product.quantity,
                                "OUT",
                                "Write off expired stock"
                              )
                            }
                            className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
                          >
                            Write Off Expired Stock
                          </button>
                        ) : (
                          <span className="inline-flex w-fit rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            Written Off (0 qty)
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Expiring in 30 Days */}
              <section className="rounded-2xl border border-amber-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-amber-500/30 dark:bg-[#1E293B]">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    <div>
                      <h2 className="text-base font-semibold text-amber-950 dark:text-amber-200">
                        Expiring in 30 Days
                      </h2>
                      <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                        Prioritize clearance or supplier return
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    {radarLists.expiringSoon.length}
                  </span>
                </div>

                {radarLists.expiringSoon.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    No items expiring in the next 30 days.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {radarLists.expiringSoon.map(({ product, days }) => (
                      <div
                        key={product.id}
                        className="flex flex-col gap-3 rounded-xl border border-amber-100 bg-amber-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/20 dark:bg-amber-500/10"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {product.name}
                          </p>
                          <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
                            {days === 0
                              ? "Expires today"
                              : `Expires in ${days} days`}{" "}
                            ({product.meta?.expiryDate}) &bull; Qty:{" "}
                            <span className="font-bold">{product.quantity}</span>
                          </p>
                        </div>

                        {product.quantity > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              adjustStock(
                                product.id,
                                -product.quantity,
                                "OUT",
                                "Write off near-expiry stock"
                              )
                            }
                            className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-200 dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200 dark:hover:bg-amber-500/30"
                          >
                            Write Off Expired Stock
                          </button>
                        ) : (
                          <span className="inline-flex w-fit rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            Cleared (0 qty)
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-4 text-sm text-slate-600 dark:border-slate-800 dark:bg-[#1E293B] dark:text-slate-300">
              Expiry alerts are disabled for{" "}
              <span className="font-semibold">
                {activeStoreConfig?.label ?? "this store type"}
              </span>
              . Switch to Medical or Grocery in Store Setup if you sell
              perishable goods.
            </div>
          )}

          {/* Out / Low Stock Items */}
          <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PackageX className="h-5 w-5 text-[#4F46E5] dark:text-indigo-400" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Out &amp; Low Stock Items
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Replenish items at or below minimum stock levels
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {radarLists.lowOrOut.length}
              </span>
            </div>

            {radarLists.lowOrOut.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
                All products are well-stocked.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {radarLists.lowOrOut.map((product) => {
                  const isOut = product.quantity === 0;
                  return (
                    <div
                      key={product.id}
                      className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {product.name}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              isOut
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                                : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                            }`}
                          >
                            {isOut ? "Out of Stock" : "Low Stock"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {product.sku} &bull; On hand:{" "}
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {product.quantity}
                          </span>{" "}
                          / Min: {product.minStock} &bull; Supplier:{" "}
                          {product.supplier}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          adjustStock(
                            product.id,
                            15,
                            "IN",
                            "Owner +15 quick restock"
                          )
                        }
                        className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl bg-[#4F46E5] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        +15 Quick Restock
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 4: Staff Permissions & Security */}
      {activeTab === "security" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Staff Permissions */}
          <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Staff Permissions
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Control what staff can view and modify outside the Owner
              Dashboard
            </p>

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-[#0F172A]">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Hide Cost Price &amp; Profit Margins from Staff
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Removes cost price &amp; margin data from Overview and
                    Inventory Catalog.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.hideCostFromStaff}
                  aria-label="Hide Cost Price and Profit Margins from Staff"
                  onClick={() =>
                    updateSettings({
                      hideCostFromStaff: !settings.hideCostFromStaff,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                    settings.hideCostFromStaff
                      ? "bg-[#4F46E5]"
                      : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow-xs transition-transform ${
                      settings.hideCostFromStaff
                        ? "translate-x-5.5"
                        : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-[#0F172A]">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Allow Staff to Delete Products
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Shows the Delete action button on the Inventory Catalog
                    page.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.allowStaffDelete}
                  aria-label="Allow Staff to Delete Products"
                  onClick={() =>
                    updateSettings({
                      allowStaffDelete: !settings.allowStaffDelete,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                    settings.allowStaffDelete
                      ? "bg-[#4F46E5]"
                      : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow-xs transition-transform ${
                      settings.allowStaffDelete
                        ? "translate-x-5.5"
                        : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Reset All Demo Data */}
            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Demo Data Reset
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Restore MedCare Pharmacy and UrbanTech Retail with default
                inventory, movements, and settings.
              </p>

              {!confirmingReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset All Demo Data
                </button>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-500/30 dark:bg-rose-500/15">
                  <span className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                    Confirm restoring all demo data?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      resetDemoData();
                      setConfirmingReset(false);
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Change 4-Digit Owner PIN */}
          <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-2xs dark:border-slate-800 dark:bg-[#1E293B]">
            <div className="mb-4 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#4F46E5] dark:text-indigo-400" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Change 4-Digit Owner PIN
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Update the PIN required to unlock this Owner Dashboard
                </p>
              </div>
            </div>

            <form onSubmit={handlePinChangeSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="current-pin"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Current PIN
                </label>
                <input
                  id="current-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={currentPin}
                  onChange={(e) => {
                    setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 4));
                    setPinChangeError(null);
                    setPinChangeSuccess(null);
                  }}
                  placeholder="••••"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
                />
              </div>

              <div>
                <label
                  htmlFor="new-pin"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  New 4-Digit PIN
                </label>
                <input
                  id="new-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) => {
                    setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4));
                    setPinChangeError(null);
                    setPinChangeSuccess(null);
                  }}
                  placeholder="••••"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-pin"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Confirm New PIN
                </label>
                <input
                  id="confirm-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(e) => {
                    setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4));
                    setPinChangeError(null);
                    setPinChangeSuccess(null);
                  }}
                  placeholder="••••"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#4F46E5] focus:bg-[#FFFFFF] dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:focus:border-indigo-400"
                />
              </div>

              {pinChangeError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {pinChangeError}
                </p>
              )}
              {pinChangeSuccess && (
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {pinChangeSuccess}
                </p>
              )}

              <button
                type="submit"
                className="rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
              >
                Update Owner PIN
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
